import { timeOnDay } from '../logic/edit'
import {
  addDays,
  addMonths,
  createCalculator,
  formatSigned,
  isoWeek,
  monthSummary,
  weekTone,
  type Settings,
} from '../logic/rules'
import { dayKey, formatHM } from '../logic/time'
import { tone } from './Home'
import { Header, Icon, IconButton, SumRow } from './parts'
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
  const calc = createCalculator(data.blocks, data.days, settings, now)
  const m = monthSummary(calc, month, dayKey(now), settings.startDay)

  return (
    <main className="screen">
      <Header
        left={<IconButton label="Vorheriger Monat" onClick={() => onChangeMonth(addMonths(month, -1))}>{Icon.prev}</IconButton>}
        title={monthTitle.format(noon(`${month}-01`))}
        right={<IconButton label="Nächster Monat" onClick={() => onChangeMonth(addMonths(month, 1))}>{Icon.next}</IconButton>}
      />

      <ul className="list top">
        {m.weeks.map((w) => {
          const empty = w.state === 'future' || (w.state === 'before' && w.totalMs === 0)
          const color = weekTone(w, w.state)
          return (
            <li key={w.monday}>
              <button className="row entry" onClick={() => onOpenWeek(w.monday)}>
                <span className={w.state === 'running' ? 'name today' : 'name'}>Woche {isoWeek(w.monday)}</span>
                <span className="date-col">
                  {dayMonth.format(noon(w.monday))} – {dayMonth.format(noon(addDays(w.monday, 6)))}
                </span>
                <span className="tag" />
                <span className="amount neutral">{empty ? '' : formatHM(w.totalMs)}</span>
                <span className={`amount balance ${color}`}>{empty ? '–' : formatSigned(w.balanceMs)}</span>
              </button>
            </li>
          )
        })}
      </ul>

      <section className="sums">
        <SumRow label="Summe" value={formatHM(m.totalMs)} />
        <SumRow label={`Soll (${m.doneWeeks} ${m.doneWeeks === 1 ? 'Woche' : 'Wochen'})`} value={`− ${formatHM(m.targetMs)}`} />
        <SumRow result label="Saldo" value={formatSigned(m.balanceMs)} tone={tone(m.balanceMs)} />
      </section>
      <p className="info">Gerechnet werden nur abgeschlossene Wochen.</p>
    </main>
  )
}
