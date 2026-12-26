import { useState } from 'react'
import { setPause } from '../db'
import { timeOnDay } from '../logic/edit'
import type { DaySummary } from '../logic/rules'
import { PAUSE_OPTIONS, Segment, Sheet } from './parts'

const short = new Intl.DateTimeFormat('de-DE', { weekday: 'short' })
const label = (day: string) => short.format(timeOnDay(day, '12:00')).replace('.', '')

interface Props {
  days: DaySummary[]
  today: string
  onClose: () => void
}

/** Pause für einen Tag der Woche auswählen */
export function PauseSheet({ days, today, onClose }: Props) {
  // Vorauswahl: heute, sonst der letzte Tag mit Arbeitszeit, sonst Montag
  const initial =
    days.find((d) => d.day === today) ?? [...days].reverse().find((d) => d.blocksMs > 0) ?? days[0]
  const [day, setDay] = useState(initial.day)
  const [minutes, setMinutes] = useState(initial.pauseMin || 30)

  function selectDay(next: string) {
    setDay(next)
    setMinutes(days.find((d) => d.day === next)?.pauseMin || 30)
  }

  async function save() {
    await setPause(day, minutes)
    onClose()
  }

  return (
    <Sheet title="Pause hinzufügen">
      <div className="field-label">Tag</div>
      <Segment options={days.map((d) => ({ value: d.day, label: label(d.day) }))} value={day} onChange={selectDay} />
      <div className="field-label">Minuten</div>
      <Segment options={PAUSE_OPTIONS} value={minutes} onChange={setMinutes} />
      <button className="action start" onClick={save}>Speichern</button>
      <button className="plain" onClick={onClose}>Abbrechen</button>
    </Sheet>
  )
}
