import Dexie, { type Table } from 'dexie'
import { dayKey, type Block } from './logic/time'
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
    // Version 2: Pause wird pro Tag in Minuten gespeichert statt als an/aus
    this.version(2)
      .stores({})
      .upgrade(async (tx) => {
        const old = await tx.table('settings').get('pauseMin')
        const length = typeof old?.value === 'number' ? old.value : 30
        await tx.table('days').toCollection().modify((d) => {
          d.pauseMin = d.pause ? length : 0
          delete d.pause
        })
        await tx.table('settings').delete('pauseMin')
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

/** Pause für einen Tag in Minuten setzen (0 = keine) */
export async function setPause(day: string, pauseMin: number): Promise<void> {
  await db.transaction('rw', db.days, async () => {
    const cur = await db.days.get(day)
    await db.days.put({ day, absence: cur?.absence ?? null, pauseMin })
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

export async function setSetting(key: keyof Settings, value: number | string): Promise<void> {
  await db.settings.put({ key, value })
}

/** Mehrere Tage auf einmal als Abwesenheit markieren (oder mit null die Markierung entfernen) */
export async function setAbsenceRange(days: string[], absence: DayInfo['absence']): Promise<void> {
  await db.transaction('rw', db.days, async () => {
    const existing = await db.days.bulkGet(days)
    await db.days.bulkPut(days.map((day, i) => ({ day, pauseMin: existing[i]?.pauseMin ?? 0, absence })))
  })
}

/**
 * Tracking komplett zurücksetzen: alle Zeiten, Pausen, Abwesenheiten und der Anfangssaldo werden gelöscht.
 * Die Wochenstunden bleiben. Gezählt wird ab der Woche, die am angegebenen Montag beginnt.
 */
export async function resetTracking(startMonday: string): Promise<void> {
  await db.transaction('rw', db.blocks, db.days, db.settings, async () => {
    await Promise.all([db.blocks.clear(), db.days.clear(), db.settings.delete('initialMin')])
    await db.settings.put({ key: 'startDay', value: startMonday })
  })
}
