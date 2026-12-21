import Dexie, { type Table } from 'dexie'
import { dayKey, type Block } from './logic/time'
import { createBackup, type Backup } from './logic/backup'
import { DEFAULTS, mondayOf, type DayInfo, type Settings } from './logic/rules'

export interface Setting {
  key: string
  value: unknown
}

class AzDatabase extends Dexie {
  blocks!: Table<Block, number>
  days!: Table<DayInfo, string>
  settings!: Table<Setting, string>

  constructor() {
    super('az-tracker')
    this.version(1).stores({
      blocks: '++id, day, end',
      days: 'day',
      settings: 'key',
    })
  }
}

export const db = new AzDatabase()

/** Der laufende Block (ohne Endzeit), falls es einen gibt */
export async function getRunning(): Promise<Block | undefined> {
  const all = await db.blocks.toArray()
  return all.find((b) => b.end === null)
}

/** Timer starten. Läuft schon einer, passiert nichts. */
export async function startTimer(now = Date.now()): Promise<void> {
  await db.transaction('rw', db.blocks, async () => {
    if (await getRunning()) return
    await db.blocks.add({ day: dayKey(now), start: now, end: null })
  })
}

/** Laufenden Timer stoppen */
export async function stopTimer(now = Date.now()): Promise<void> {
  await db.transaction('rw', db.blocks, async () => {
    const running = await getRunning()
    if (running?.id != null) await db.blocks.update(running.id, { end: now })
  })
}

/** Browser bitten, die Daten nicht von sich aus zu löschen */
export async function requestPersistentStorage(): Promise<void> {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) {
      await navigator.storage.persist()
    }
  } catch {
    // nicht unterstützt – die App funktioniert trotzdem
  }
}

/** Pause für einen Tag an- oder ausschalten */
export async function togglePause(day: string): Promise<void> {
  await db.transaction('rw', db.days, async () => {
    const cur = await db.days.get(day)
    await db.days.put({ day, absence: cur?.absence ?? null, pause: !(cur?.pause ?? false) })
  })
}

/** Einstellungen aus der Datenbank, fehlende Werte werden mit den Standardwerten ergänzt */
export function toSettings(rows: Setting[], today: string): Settings {
  const stored = Object.fromEntries(rows.map((r) => [r.key, r.value]))
  return { ...DEFAULTS, startDay: mondayOf(today), ...stored } as Settings
}

/** Beim allerersten Start das Startdatum festhalten: Montag der aktuellen Woche */
export async function ensureStartDay(): Promise<void> {
  await db.transaction('rw', db.settings, async () => {
    if (!(await db.settings.get('startDay'))) {
      await db.settings.put({ key: 'startDay', value: mondayOf(dayKey(Date.now())) })
    }
  })
}

/** Block von Hand hinzufügen */
export async function addBlock(day: string, start: number, end: number): Promise<void> {
  await db.blocks.add({ day, start, end })
}

export async function updateBlock(id: number, patch: { start?: number; end?: number }): Promise<void> {
  await db.blocks.update(id, patch)
}

export async function deleteBlock(id: number): Promise<void> {
  await db.blocks.delete(id)
}

/** Tag als Urlaub, Krank oder Feiertag markieren (null = keine Abwesenheit) */
export async function setAbsence(day: string, absence: DayInfo['absence']): Promise<void> {
  await db.transaction('rw', db.days, async () => {
    const cur = await db.days.get(day)
    await db.days.put({ day, pause: cur?.pause ?? false, absence })
  })
}

export async function setSetting(key: keyof Settings, value: number | string): Promise<void> {
  await db.settings.put({ key, value })
}

/** Alle Daten als Backup */
export async function exportBackup(): Promise<Backup> {
  const [blocks, days, settings] = await Promise.all([
    db.blocks.toArray(),
    db.days.toArray(),
    db.settings.toArray(),
  ])
  return createBackup(blocks, days, settings, Date.now())
}

/** Ersetzt alle Daten durch den Inhalt eines (bereits geprüften) Backups */
export async function importBackup(backup: Backup): Promise<void> {
  await db.transaction('rw', db.blocks, db.days, db.settings, async () => {
    await Promise.all([db.blocks.clear(), db.days.clear(), db.settings.clear()])
    await db.blocks.bulkAdd(backup.blocks)
    await db.days.bulkAdd(backup.days)
    await db.settings.bulkAdd(backup.settings)
  })
}

/** Hat der Browser zugesichert, die Daten nicht von sich aus zu löschen? */
export async function isStoragePersistent(): Promise<boolean | null> {
  try {
    return navigator.storage?.persisted ? await navigator.storage.persisted() : null
  } catch {
    return null
  }
}

/** Mehrere Tage auf einmal als Abwesenheit markieren (oder mit null die Markierung entfernen) */
export async function setAbsenceRange(days: string[], absence: DayInfo['absence']): Promise<void> {
  await db.transaction('rw', db.days, async () => {
    const existing = await db.days.bulkGet(days)
    await db.days.bulkPut(days.map((day, i) => ({ day, pause: existing[i]?.pause ?? false, absence })))
  })
}
