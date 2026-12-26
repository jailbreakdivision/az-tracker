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
  type Settings,
} from '../logic/rules'
import { dayKey, formatHM } from '../logic/time'
import { Header, Icon, IconButton, SumRow } from './parts'
import type { Data } from './useData'

const weekday = new Intl.DateTimeFormat('de-DE', { weekday: 'long' })
const dayMonth = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'numeric' })

const noon = (day: string) => timeOnDay(day, '12:00')

interface Props {
  data: Data
  settings: Settings
  now: number
  monday: string
  onChangeWeek: (monday: string) => void
  onOpenDay: (day: string) => void
}

export function WeekView({ data, settings, now, monday, onChangeWeek, onOpenDay }: Props) {
  const today = dayKey(now)
  const week = createCalculator(data.blocks, data.days, settings, now).week(monday)
  const state = weekState(monday, today, settings.startDay)

  return (
    <main className="screen">
      <Header
        left={<IconButton label="Vorherige Woche" onClick={() => onChangeWeek(addDays(monday, -7))}>{Icon.prev}</IconButton>}
        title={`Woche ${isoWeek(monday)}`}
        right={<IconButton label="Nächste Woche" onClick={() => onChangeWeek(addDays(monday, 7))}>{Icon.next}</IconButton>}
      />

      <ul className="list top">
        {week.days.map((d) => (
          <li key={d.day}>
            <button className="row entry" onClick={() => onOpenDay(d.day)}>
              <span className={d.day === today ? 'name today' : 'name'}>{weekday.format(noon(d.day))}</span>
              <span className="date-col">{dayMonth.format(noon(d.day))}</span>
              <span className="tag">{absenceLabel(d)}</span>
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
    </main>
  )
}
