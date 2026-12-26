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
    // Version 2 und 3: Pausen gibt es nicht mehr, alte Angaben dazu werden entfernt
    this.version(2).stores({})
    this.version(3)
      .stores({})
      .upgrade(async (tx) => {
        await tx.table('days').toCollection().modify((d) => {
          delete d.pause
          delete d.pauseMin
        })
        await tx.table('days').filter((d) => !d.absence).delete()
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

/** Tage als Abwesenheit markieren, mit null wird die Markierung entfernt */
export async function setAbsenceRange(days: string[], absence: DayInfo['absence']): Promise<void> {
  if (absence) await db.days.bulkPut(days.map((day) => ({ day, absence })))
  else await db.days.bulkDelete(days)
}

/**
 * Tracking komplett zurücksetzen: alle Zeiten, Abwesenheiten und der Anfangssaldo werden gelöscht.
 * Die Wochenstunden bleiben. Gezählt wird ab der Woche, die am angegebenen Montag beginnt.
 */
export async function resetTracking(startMonday: string): Promise<void> {
  await db.transaction('rw', db.blocks, db.days, db.settings, async () => {
    await Promise.all([db.blocks.clear(), db.days.clear(), db.settings.delete('initialMin')])
    await db.settings.put({ key: 'startDay', value: startMonday })
  })
}
