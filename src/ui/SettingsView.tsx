import { useEffect, useState } from 'react'
import { setAbsenceRange, setSetting } from '../db'
import { timeOnDay } from '../logic/edit'
import { holidayName } from '../logic/holidays'
import { parseDuration } from '../logic/input'
import { addDays, countWorkdays, formatSigned, groupAbsences, MIN, type AbsenceRange, type Settings } from '../logic/rules'
import { dayKey, formatHM } from '../logic/time'
import { AbsenceSheet } from './AbsenceSheet'
import { Header, Icon, LinkRow } from './parts'
import { ResetSheet } from './ResetSheet'
import type { Data } from './useData'

declare const __BUILD__: string

const buildFormat = new Intl.DateTimeFormat('de-DE', { dateStyle: 'short', timeStyle: 'short' })
const dateFormat = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'numeric', year: 'numeric' })
const showDate = (day: string) => dateFormat.format(timeOnDay(day, '12:00'))

const TYPE_LABEL = { urlaub: 'Urlaub', krank: 'Krank', feiertag: 'Feiertag' } as const

function rangeText({ days }: AbsenceRange): string {
  const first = showDate(days[0])
  const last = showDate(days[days.length - 1])
  const n = countWorkdays(days)
  return `${first === last ? first : `${first} – ${last}`} · ${n} ${n === 1 ? 'Arbeitstag' : 'Arbeitstage'}`
}

/** Der nächste gesetzliche Feiertag ab heute */
function nextHoliday(today: string): string {
  let day = today
  while (!holidayName(day)) day = addDays(day, 1)
  return `${holidayName(day)}, ${showDate(day)}`
}

/** Textfeld, das erst beim Verlassen speichert und ungültige Eingaben rot markiert */
function Field(props: {
  label: string
  hint: string
  value: string
  parse: (text: string) => number | null
  onSave: (value: number) => void
}) {
  const [text, setText] = useState(props.value)
  const [focused, setFocused] = useState(false)
  useEffect(() => {
    if (!focused) setText(props.value)
  }, [props.value, focused])

  return (
    <label className="row">
      <span>
        {props.label}
        <small>{props.hint}</small>
      </span>
      <input
        type="text"
        autoComplete="off"
        className={props.parse(text) === null ? 'bad' : ''}
        value={text}
        onFocus={(e) => {
          setFocused(true)
          e.target.select()
        }}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          setFocused(false)
          const v = props.parse(text)
          if (v === null) setText(props.value)
          else props.onSave(v)
          // Nach dem Schließen der Tastatur die Seite wieder gerade rücken
          window.scrollTo(0, 0)
        }}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      />
    </label>
  )
}

interface Props {
  data: Data
  settings: Settings
  now: number
}

export function SettingsView({ data, settings, now }: Props) {
  const [sheet, setSheet] = useState<'absence' | 'reset' | null>(null)
  const today = dayKey(now)

  function remove(range: AbsenceRange) {
    if (confirm(`${TYPE_LABEL[range.type]} löschen?\n${rangeText(range)}`)) setAbsenceRange(range.days, null)
  }

  return (
    <>
      <main className="screen">
        <Header title="Einstellungen" />

        <section className="section first">
          <div className="label">Arbeitszeit</div>
          <Field
            label="Wochenstunden"
            hint="Soll pro Woche"
            value={formatHM(settings.weeklyMin * MIN)}
            parse={(t) => {
              const v = parseDuration(t)
              return v !== null && v <= 168 * 60 ? v : null
            }}
            onSave={(v) => setSetting('weeklyMin', v)}
          />
          <Field
            label="Anfangssaldo"
            hint="z. B. 12:30 oder -4:15"
            value={formatSigned(settings.initialMin * MIN)}
            parse={(t) => parseDuration(t, true)}
            onSave={(v) => setSetting('initialMin', v)}
          />
        </section>

        <section className="section">
          <div className="label">Urlaub und Krankheit</div>
          <LinkRow label="Zeitraum eintragen" onClick={() => setSheet('absence')} icon={Icon.plus} />
          <ul className="list">
            {groupAbsences(data.days).map((range) => (
              <li key={range.days[0]} className="row">
                <span>
                  {TYPE_LABEL[range.type]}
                  <small>{rangeText(range)}</small>
                </span>
                <button className="del" aria-label="Eintrag löschen" onClick={() => remove(range)}>{Icon.close}</button>
              </li>
            ))}
          </ul>
        </section>

        <section className="section">
          <div className="label">Feiertage</div>
          <div className="row">
            <span>
              Nordrhein-Westfalen
              <small>Nächster: {nextHoliday(today)}</small>
            </span>
            <span className="side">automatisch</span>
          </div>
        </section>

        <button className="secondary danger" onClick={() => setSheet('reset')}>Tracking zurücksetzen</button>
        <p className="build">Version vom {buildFormat.format(new Date(__BUILD__))}</p>
      </main>
      {sheet === 'absence' && <AbsenceSheet startDay={today} onClose={() => setSheet(null)} />}
      {sheet === 'reset' && <ResetSheet today={today} onClose={() => setSheet(null)} />}
    </>
  )
}
