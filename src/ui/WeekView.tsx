import { timeOnDay } from '../logic/edit'
import {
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
import { ABSENCE_LABEL } from './Home'
import type { Data } from './useData'

const weekday = new Intl.DateTimeFormat('de-DE', { weekday: 'short' })
const dayMonth = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'numeric' })
const fullDate = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short', year: 'numeric' })

const noon = (day: string) => timeOnDay(day, '12:00')

/** "21.–27. Dez. 2026" */
export function weekRange(monday: string): string {
  return `${dayMonth.format(noon(monday))}–${fullDate.format(noon(addDays(monday, 6)))}`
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
  const today = dayKey(now)
  const dailyMs = settings.dailyMin * MIN
  const week = createCalculator(data.blocks, data.days, settings, now).week(monday)
  const state = weekState(monday, today, settings.startDay)
  const tone = weekTone(week, state)

  return (
    <main className="screen">
      <section className="daynav first">
        <button aria-label="Vorherige Woche" onClick={() => onChangeWeek(addDays(monday, -7))}>‹</button>
        <div className="daytitle">
          KW {isoWeek(monday)}
          <div className="sub">{weekRange(monday)}</div>
        </div>
        <button aria-label="Nächste Woche" onClick={() => onChangeWeek(addDays(monday, 7))}>›</button>
      </section>

      <section className="stats three">
        <div>
          <div className="label">Summe</div>
          <div className="mid">{formatHM(week.creditedMs)}</div>
        </div>
        <div>
          <div className="label">Soll</div>
          <div className="mid">{formatHM(week.targetMs)}</div>
        </div>
        <div>
          <div className="label">Saldo</div>
          <div className={`mid ${tone}`}>{formatSigned(week.balanceMs)}</div>
        </div>
      </section>
      {state === 'running' && <p className="empty">Laufende Woche. Zählt erst nach Sonntag zum Gesamtsaldo.</p>}
      {state === 'before' && <p className="empty">Liegt vor dem Startdatum. Zählt nicht zum Gesamtsaldo.</p>}

      <ul className="list">
        {week.days.map((d) => {
          const t = dayTone(d, dailyMs)
          const worked = d.creditedMs > 0
          return (
            <li key={d.day}>
              <button className={`row cols ${t}`} onClick={() => onOpenDay(d.day)}>
                <span className={d.day === today ? 'name today' : 'name'}>
                  {weekday.format(noon(d.day)).replace('.', '')}
                  <span className="sub"> {dayMonth.format(noon(d.day))}</span>
                </span>
                <span className="note">{d.absence ? ABSENCE_LABEL[d.absence] : ''}</span>
                <span className="num">{worked ? formatHM(d.creditedMs) : '–'}</span>
                <span className="num dev">{worked ? formatSigned(d.creditedMs - dailyMs) : ''}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </main>
  )
}
