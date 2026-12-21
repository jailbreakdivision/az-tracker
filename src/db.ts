import Dexie, { type Table } from 'dexie'
import { dayKey, type Block } from './logic/time'

/** Zusatzinfos zu einem Tag (ab Phase 2 und 3 genutzt) */
export interface DayInfo {
  day: string
  /** Pause abziehen an/aus */
  pause: boolean
  absence: 'urlaub' | 'krank' | 'feiertag' | null
}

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
