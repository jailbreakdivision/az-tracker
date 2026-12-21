// Backup (Export/Import) und das Lesen von Eingaben in den Einstellungen.

import type { DayInfo } from './rules'
import type { Block } from './time'

export interface Backup {
  app: 'az-tracker'
  version: 1
  exportedAt: string
  blocks: Block[]
  days: DayInfo[]
  settings: { key: string; value: unknown }[]
}

const DAY = /^\d{4}-\d{2}-\d{2}$/
const ABSENCES = [null, 'urlaub', 'krank', 'feiertag']

/** Welche Einstellungen es gibt und welche Werte gültig sind */
const SETTING_CHECKS: Record<string, (v: unknown) => boolean> = {
  weeklyMin: (v) => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 168 * 60,
  dailyMin: (v) => Number.isInteger(v) && (v as number) > 0 && (v as number) <= 24 * 60,
  pauseMin: (v) => Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 240,
  initialMin: (v) => Number.isInteger(v),
  startDay: (v) => typeof v === 'string' && DAY.test(v),
}

export function createBackup(
  blocks: Block[],
  days: DayInfo[],
  settings: { key: string; value: unknown }[],
  now: number,
): Backup {
  return { app: 'az-tracker', version: 1, exportedAt: new Date(now).toISOString(), blocks, days, settings }
}

/** Liest eine Backup-Datei und prüft sie vollständig. Bei Fehlern gibt es eine verständliche Meldung. */
export function parseBackup(text: string): Backup {
  let raw: unknown
  try {
    raw = JSON.parse(text)
  } catch {
    throw new Error('Die Datei ist keine gültige Backup-Datei.')
  }
  const b = raw as Partial<Backup>
  if (!b || typeof b !== 'object' || b.app !== 'az-tracker') {
    throw new Error('Die Datei stammt nicht aus dieser App.')
  }
  if (b.version !== 1) throw new Error('Diese Backup-Version wird nicht unterstützt.')
  if (!Array.isArray(b.blocks) || !Array.isArray(b.days) || !Array.isArray(b.settings)) {
    throw new Error('Die Backup-Datei ist unvollständig.')
  }

  const blocks: Block[] = b.blocks.map((x) => {
    const ok =
      x &&
      typeof x.day === 'string' &&
      DAY.test(x.day) &&
      Number.isFinite(x.start) &&
      (x.end === null || (Number.isFinite(x.end) && (x.end as number) >= x.start))
    if (!ok) throw new Error('Die Backup-Datei enthält einen fehlerhaften Zeitblock.')
    const block: Block = { day: x.day, start: x.start, end: x.end }
    if (Number.isInteger(x.id)) block.id = x.id
    return block
  })
  if (blocks.filter((x) => x.end === null).length > 1) {
    throw new Error('Die Backup-Datei enthält mehrere laufende Timer.')
  }

  const days: DayInfo[] = b.days.map((x) => {
    const ok = x && typeof x.day === 'string' && DAY.test(x.day) && typeof x.pause === 'boolean' && ABSENCES.includes(x.absence)
    if (!ok) throw new Error('Die Backup-Datei enthält einen fehlerhaften Tag.')
    return { day: x.day, pause: x.pause, absence: x.absence }
  })

  const settings = b.settings.map((x) => {
    const check = x && typeof x.key === 'string' ? SETTING_CHECKS[x.key] : undefined
    if (!check || !check(x.value)) throw new Error('Die Backup-Datei enthält eine fehlerhafte Einstellung.')
    return { key: x.key, value: x.value }
  })

  return { app: 'az-tracker', version: 1, exportedAt: String(b.exportedAt ?? ''), blocks, days, settings }
}

/** Dateiname mit Datum, z. B. "az-tracker-backup-2026-12-21.json" */
export function backupFileName(day: string): string {
  return `az-tracker-backup-${day}.json`
}

/**
 * Liest eine Dauer aus einer Eingabe: "32", "32:30", "32,5", "-1:15".
 * Ergebnis in Minuten, oder null bei ungültiger Eingabe.
 */
export function parseDuration(text: string, allowNegative = false): number | null {
  const m = text.trim().match(/^([+\-−–])?\s*(\d{1,4})(?::(\d{1,2})|[.,](\d{1,2}))?$/)
  if (!m) return null
  const negative = m[1] !== undefined && m[1] !== '+'
  if (negative && !allowNegative) return null
  let minutes = Number(m[2]) * 60
  if (m[3] !== undefined) {
    if (Number(m[3]) > 59) return null
    minutes += Number(m[3])
  } else if (m[4] !== undefined) {
    minutes += Math.round(Number(`0.${m[4]}`) * 60)
  }
  return negative && minutes !== 0 ? -minutes : minutes
}
