import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'

/** Alle Daten der App, aktualisiert sich automatisch bei jeder Änderung */
export function useData() {
  return useLiveQuery(async () => {
    const [blocks, days, settings] = await Promise.all([
      db.blocks.toArray(),
      db.days.toArray(),
      db.settings.toArray(),
    ])
    return { blocks, days, settings }
  }, [])
}

export type Data = NonNullable<ReturnType<typeof useData>>
