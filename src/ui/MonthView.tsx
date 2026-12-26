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
import { Header, Icon, IconButton, SumRow } from './parts'
import type { Data } from './useData'

const monthName = new Intl.DateTimeFormat('de-DE', { month: 'long' })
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
  const weeks = mondaysInMonth(month).map((monday) => {
    const week = calc.week(monday)
    const state = weekState(monday, today, settings.startDay)
    return { ...week, state, tone: weekTone(week, state) }
  })
  // In die Rechnung gehen nur abgeschlossene Wochen ein, genau wie beim Gesamtsaldo
  const done = weeks.filter((w) => w.state === 'done')
  const total = done.reduce((n, w) => n + w.totalMs, 0)
  const target = done.reduce((n, w) => n + w.targetMs, 0)
  const balance = total - target

  return (
    <main className="screen">
      <Header
        left={<IconButton label="Vorheriger Monat" onClick={() => onChangeMonth(addMonths(month, -1))}>{Icon.prev}</IconButton>}
        title={monthName.format(noon(`${month}-01`))}
        sub={month.slice(0, 4)}
        right={<IconButton label="Nächster Monat" onClick={() => onChangeMonth(addMonths(month, 1))}>{Icon.next}</IconButton>}
      />

      <ul className="list top">
        {weeks.map((w) => {
          const empty = w.state === 'future' || (w.state === 'before' && w.totalMs === 0)
          return (
            <li key={w.monday}>
              <button className="row entry" onClick={() => onOpenWeek(w.monday)}>
                <span className={w.state === 'running' ? 'today' : ''}>
                  Woche {isoWeek(w.monday)}
                  <small>
                    {dayMonth.format(noon(w.monday))} – {dayMonth.format(noon(addDays(w.monday, 6)))}
                    {w.state === 'running' ? ' · läuft noch' : ''}
                  </small>
                </span>
                <span className={`amount ${w.tone}`}>
                  {empty ? '–' : formatHM(w.totalMs)}
                  <small>{empty ? '' : formatSigned(w.balanceMs)}</small>
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      <section className="sums">
        <SumRow label="Summe" value={formatHM(total)} />
        <SumRow label={`Soll (${done.length} ${done.length === 1 ? 'Woche' : 'Wochen'})`} value={`− ${formatHM(target)}`} />
        <SumRow
          result
          label="Saldo"
          value={formatSigned(balance)}
          tone={balance > 0 ? 'pos' : balance < 0 ? 'neg' : ''}
        />
      </section>
      <p className="info">Gerechnet werden nur abgeschlossene Wochen.</p>
    </main>
  )
}
