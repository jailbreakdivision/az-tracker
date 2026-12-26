import { useState } from 'react'
import { setAbsenceRange } from '../db'
import { countWorkdays, rangeDays } from '../logic/rules'
import { Segment, Sheet } from './parts'

const TYPES: { value: 'urlaub' | 'krank'; label: string }[] = [
  { value: 'urlaub', label: 'Urlaub' },
  { value: 'krank', label: 'Krank' },
]

interface Props {
  /** Vorbelegung für "Von" und "Bis" */
  startDay: string
  onClose: () => void
}

/** Urlaub oder Krankheit für einen Zeitraum eintragen */
export function AbsenceSheet({ startDay, onClose }: Props) {
  const [from, setFrom] = useState(startDay)
  const [to, setTo] = useState(startDay)
  const [type, setType] = useState<'urlaub' | 'krank'>('urlaub')

  const days = from && to ? rangeDays(from, to) : []
  const workdays = countWorkdays(days)
  const valid = workdays > 0 && days.length <= 366

  let info = `${workdays} ${workdays === 1 ? 'Arbeitstag wird' : 'Arbeitstage werden'} angerechnet (Mo–Do, ohne Feiertage)`
  if (!from || !to) info = 'Bitte beide Daten auswählen.'
  else if (to < from) info = 'Das Ende liegt vor dem Anfang.'
  else if (days.length > 366) info = 'Der Zeitraum ist zu lang (höchstens ein Jahr).'
  else if (workdays === 0) info = 'Im Zeitraum liegt kein Arbeitstag (Mo–Do, ohne Feiertage).'

  async function save() {
    if (!valid) return
    await setAbsenceRange(days, type)
    onClose()
  }

  return (
    <Sheet title="Urlaub oder Krankheit">
      <Segment options={TYPES} value={type} onChange={setType} />
      <label className="row">
        <span>Von</span>
        <input
          type="date"
          value={from}
          onChange={(e) => {
            setFrom(e.target.value)
            // "Bis" mitziehen, damit der Zeitraum gültig bleibt
            if (e.target.value > to) setTo(e.target.value)
          }}
        />
      </label>
      <label className="row">
        <span>Bis</span>
        <input type="date" value={to} min={from} onChange={(e) => setTo(e.target.value)} />
      </label>
      <p className={valid ? 'info' : 'info bad'}>{info}</p>
      <button className="action start" disabled={!valid} onClick={save}>Speichern</button>
      <button className="plain" onClick={onClose}>Abbrechen</button>
    </Sheet>
  )
}
