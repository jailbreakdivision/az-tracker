import { useState } from 'react'
import { timeOnDay } from '../logic/edit'
import {
  absenceLabel,
  addDays,
  createCalculator,
  dayTone,
  formatSigned,
  isoWeek,
  MIN,
  weekState,
  weekTone,
  type DaySummary,
  type Settings,
} from '../logic/rules'
import { dayKey, formatHM } from '../logic/time'
import { PauseSheet } from './PauseSheet'
import { Header, Icon, IconButton, SumRow } from './parts'
import type { Data } from './useData'

const weekday = new Intl.DateTimeFormat('de-DE', { weekday: 'long' })
const dayMonth = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'numeric' })

const noon = (day: string) => timeOnDay(day, '12:00')

/** Zusatzinfo unter dem Wochentag: Datum, freier Tag, Pause */
function dayNote(d: DaySummary): string {
  const label = absenceLabel(d)
  return [
    dayMonth.format(noon(d.day)),
    d.holiday ? `${label}: ${d.holiday}` : label,
    d.pauseMin > 0 ? `${d.pauseMin} Min Pause` : null,
  ]
    .filter(Boolean)
    .join(' · ')
}

interface Props {
  data: Data
  settings: Settings
  now: number
  monday: string
  onChangeWeek: (monday: string) => void
  onOpenDay: (day: string) => void
}

export function WeekView({ data, settings, now, monday, onChangeWeek, onOpenDay }: Props) {
  const [pauseOpen, setPauseOpen] = useState(false)
  const today = dayKey(now)
  const week = createCalculator(data.blocks, data.days, settings, now).week(monday)
  const state = weekState(monday, today, settings.startDay)

  return (
    <>
      <main className="screen">
        <Header
          left={<IconButton label="Vorherige Woche" onClick={() => onChangeWeek(addDays(monday, -7))}>{Icon.prev}</IconButton>}
          title={`Woche ${isoWeek(monday)}`}
          sub={`${dayMonth.format(noon(monday))} – ${dayMonth.format(noon(addDays(monday, 6)))}`}
          right={<IconButton label="Nächste Woche" onClick={() => onChangeWeek(addDays(monday, 7))}>{Icon.next}</IconButton>}
        />

        <ul className="list top">
          {week.days.map((d) => (
            <li key={d.day}>
              <button className="row entry" onClick={() => onOpenDay(d.day)}>
                <span className={d.day === today ? 'today' : ''}>
                  {weekday.format(noon(d.day))}
                  <small>{dayNote(d)}</small>
                </span>
                <span className={`amount ${dayTone(d, settings.dailyMin * MIN)}`}>
                  {d.totalMs > 0 ? formatHM(d.totalMs) : '–'}
                </span>
              </button>
            </li>
          ))}
        </ul>

        <section className="sums">
          <SumRow label="Summe" value={formatHM(week.totalMs)} />
          <SumRow label="Wochen-Soll" value={`− ${formatHM(week.targetMs)}`} />
          <SumRow
            result
            label={state === 'running' ? 'Saldo bisher' : 'Saldo'}
            value={formatSigned(week.balanceMs)}
            tone={weekTone(week, state)}
          />
        </section>

        <button className="secondary" onClick={() => setPauseOpen(true)}>Pause hinzufügen</button>
      </main>
      {pauseOpen && <PauseSheet days={week.days} today={today} onClose={() => setPauseOpen(false)} />}
    </>
  )
}
