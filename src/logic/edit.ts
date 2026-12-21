// Regeln für das nachträgliche Bearbeiten und für vergessenes Stoppen.

import { addDays } from './rules'
import { dayKey, type Block } from './time'

const HOUR = 3600000

/** Zeitpunkt aus Kalendertag und Uhrzeit "HH:MM" (Ortszeit) */
export function timeOnDay(day: string, hhmm: string): number {
  const [y, m, d] = day.split('-').map(Number)
  const [h, min] = hhmm.split(':').map(Number)
  return new Date(y, m - 1, d, h, min).getTime()
}

/**
 * Endzeitpunkt eines Blocks aus einer Uhrzeit.
 * Liegt die Uhrzeit vor dem Start, ist der Folgetag gemeint (Arbeit über Mitternacht).
 */
export function resolveEnd(day: string, start: number, hhmm: string): number {
  const end = timeOnDay(day, hhmm)
  return end < start ? timeOnDay(addDays(day, 1), hhmm) : end
}

/** Endet der Block an einem späteren Kalendertag, als er begonnen hat? */
export function endsNextDay(b: Block): boolean {
  return b.end !== null && dayKey(b.end) !== dayKey(b.start)
}

/** Überschneiden sich zwei der Blöcke zeitlich? Dann würde Zeit doppelt gezählt. */
export function hasOverlap(blocks: Block[], now: number): boolean {
  const sorted = [...blocks].sort((a, b) => a.start - b.start)
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i].start < (sorted[i - 1].end ?? now)) return true
  }
  return false
}

/** Regel 10: Timer läuft länger als 12 Stunden oder wurde an einem früheren Tag gestartet */
export function needsStopPrompt(running: Block | null | undefined, now: number): boolean {
  if (!running || running.end !== null) return false
  return now - running.start > 12 * HOUR || dayKey(running.start) !== dayKey(now)
}

/** Wert für ein Datum-und-Uhrzeit-Eingabefeld: "JJJJ-MM-TTTHH:MM" */
export function toLocalInput(ts: number): string {
  const d = new Date(ts)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${dayKey(ts)}T${p(d.getHours())}:${p(d.getMinutes())}`
}

export function fromLocalInput(value: string): number {
  const [day, hhmm] = value.split('T')
  return timeOnDay(day, hhmm)
}
