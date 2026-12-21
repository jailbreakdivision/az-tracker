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
import { Header, Icon, IconButton, LinkRow } from './parts'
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
  onAddAbsence: () => void
}

export function MonthView({ data, settings, now, month, onChangeMonth, onOpenWeek, onAddAbsence }: Props) {
  const today = dayKey(now)
  const calc = createCalculator(data.blocks, data.days, settings, now)

  return (
    <main className="screen">
      <Header
        title={monthName.format(noon(`${month}-01`))}
        sub={month.slice(0, 4)}
        right={
          <>
            <IconButton label="Vorheriger Monat" onClick={() => onChangeMonth(addMonths(month, -1))}>{Icon.prev}</IconButton>
            <IconButton label="Nächster Monat" onClick={() => onChangeMonth(addMonths(month, 1))}>{Icon.next}</IconButton>
          </>
        }
      />

      <div className="row cols head">
        <span>Woche</span>
        <span />
        <span className="n">Summe</span>
        <span className="n">Saldo</span>
      </div>
      <ul className="list">
        {mondaysInMonth(month).map((monday) => {
          const week = calc.week(monday)
          const state = weekState(monday, today, settings.startDay)
          const empty = state === 'future' || (state === 'before' && week.creditedMs === 0)
          return (
            <li key={monday}>
              <button className={`row cols ${weekTone(week, state)}`} onClick={() => onOpenWeek(monday)}>
                <span className={state === 'running' ? 'name today' : 'name'}>
                  <b>KW {isoWeek(monday)}</b>{' '}
                  <span>
                    {dayMonth.format(noon(monday))}–{dayMonth.format(noon(addDays(monday, 6)))}
                  </span>
                </span>
                <span className="tag">{state === 'running' ? 'läuft' : ''}</span>
                <span className="n">{empty ? '–' : formatHM(week.creditedMs)}</span>
                <span className="n">{empty ? '' : formatSigned(week.balanceMs)}</span>
              </button>
            </li>
          )
        })}
      </ul>

      <section className="section">
        <div className="label">Abwesenheit</div>
        <LinkRow label="Urlaub oder Krankheit eintragen" onClick={onAddAbsence} icon={Icon.plus} />
      </section>
    </main>
  )
}
