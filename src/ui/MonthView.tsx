import { timeOnDay } from '../logic/edit'
import {
  addDays,
  addMonths,
  createCalculator,
  formatSigned,
  isoWeek,
  mondaysInMonth,
  weekState,
  weekTone,
  type Settings,
} from '../logic/rules'
import { dayKey, formatHM } from '../logic/time'
import type { Data } from './useData'

const monthTitle = new Intl.DateTimeFormat('de-DE', { month: 'long', year: 'numeric' })
const dayMonth = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'numeric' })
const noon = (day: string) => timeOnDay(day, '12:00')

interface Props {
  data: Data
  settings: Settings
  now: number
  month: string
  onChangeMonth: (month: string) => void
  onOpenWeek: (monday: string) => void
}

export function MonthView({ data, settings, now, month, onChangeMonth, onOpenWeek }: Props) {
  const today = dayKey(now)
  const calc = createCalculator(data.blocks, data.days, settings, now)

  return (
    <main className="screen">
      <section className="daynav first">
        <button aria-label="Vorheriger Monat" onClick={() => onChangeMonth(addMonths(month, -1))}>‹</button>
        <div className="daytitle">{monthTitle.format(noon(`${month}-01`))}</div>
        <button aria-label="Nächster Monat" onClick={() => onChangeMonth(addMonths(month, 1))}>›</button>
      </section>

      <div className="row cols head-row">
        <span className="name">Woche</span>
        <span className="note" />
        <span className="num">Summe</span>
        <span className="num dev">Saldo</span>
      </div>
      <ul className="list flush">
        {mondaysInMonth(month).map((monday) => {
          const week = calc.week(monday)
          const state = weekState(monday, today, settings.startDay)
          const t = weekTone(week, state)
          const empty = state === 'future' || (state === 'before' && week.creditedMs === 0)
          return (
            <li key={monday}>
              <button className={`row cols ${t}`} onClick={() => onOpenWeek(monday)}>
                <span className={state === 'running' ? 'name today' : 'name'}>
                  KW {isoWeek(monday)}
                  <span className="sub">
                    {' '}
                    {dayMonth.format(noon(monday))}–{dayMonth.format(noon(addDays(monday, 6)))}
                  </span>
                </span>
                <span className="note">{state === 'running' ? 'läuft' : ''}</span>
                <span className="num">{empty ? '–' : formatHM(week.creditedMs)}</span>
                <span className="num dev">{empty ? '' : formatSigned(week.balanceMs)}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </main>
  )
}
