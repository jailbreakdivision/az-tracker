import { useState } from 'react'
import { setAbsenceRange } from '../db'
import { rangeDays, type DayInfo } from '../logic/rules'
import { SwitchRow } from './parts'

const TYPES: { value: DayInfo['absence']; label: string }[] = [
  { value: 'urlaub', label: 'Urlaub' },
  { value: 'krank', label: 'Krank' },
  { value: 'feiertag', label: 'Feiertag' },
  { value: null, label: 'Entfernen' },
]

interface Props {
  /** Vorbelegung für "Von" und "Bis" */
  startDay: string
  onClose: () => void
}

/** Urlaub, Krankheit oder Feiertage für einen ganzen Zeitraum eintragen */
export function AbsenceSheet({ startDay, onClose }: Props) {
  const [from, setFrom] = useState(startDay)
  const [to, setTo] = useState(startDay)
  const [type, setType] = useState<DayInfo['absence']>('urlaub')
  const [skipWeekend, setSkipWeekend] = useState(true)

  const days = from && to ? rangeDays(from, to, skipWeekend) : []
  const valid = days.length > 0 && days.length <= 366

  let info = `${days.length} ${days.length === 1 ? 'Tag' : 'Tage'} ${type === null ? 'werden zurückgesetzt' : 'werden markiert'}`
  if (to < from) info = 'Das Ende liegt vor dem Anfang.'
  else if (days.length === 0) info = 'Der Zeitraum enthält nur Wochenendtage.'
  else if (days.length > 366) info = 'Der Zeitraum ist zu lang (höchstens ein Jahr).'

  async function save() {
    if (!valid) return
    await setAbsenceRange(days, type)
    onClose()
  }

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="absence-title">
      <div className="sheet">
        <h2 id="absence-title">Abwesenheit eintragen</h2>
        <div className="segment">
          {TYPES.map((t) => (
            <button key={t.label} className={type === t.value ? 'on' : ''} aria-pressed={type === t.value} onClick={() => setType(t.value)}>
              {t.label}
            </button>
          ))}
        </div>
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
        <SwitchRow label="Samstag und Sonntag auslassen" on={skipWeekend} onToggle={() => setSkipWeekend(!skipWeekend)} />
        <p className={valid ? 'info' : 'info bad'}>{info}</p>
        <button className="action start" disabled={!valid} onClick={save}>Speichern</button>
        <button className="plain" onClick={onClose}>Abbrechen</button>
      </div>
    </div>
  )
}
