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
import { Header, Icon, IconButton, Stats } from './parts'
import type { Data } from './useData'

const weekday = new Intl.DateTimeFormat('de-DE', { weekday: 'short' })
const dayMonth = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'numeric' })

const noon = (day: string) => timeOnDay(day, '12:00')

const STATE_NOTE = { running: ' · läuft', before: ' · vor Start', future: '', done: '' } as const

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

  return (
    <main className="screen">
      <Header
        title={`KW ${isoWeek(monday)}`}
        sub={`${dayMonth.format(noon(monday))}–${dayMonth.format(noon(addDays(monday, 6)))}${STATE_NOTE[state]}`}
        right={
          <>
            <IconButton label="Vorherige Woche" onClick={() => onChangeWeek(addDays(monday, -7))}>{Icon.prev}</IconButton>
            <IconButton label="Nächste Woche" onClick={() => onChangeWeek(addDays(monday, 7))}>{Icon.next}</IconButton>
          </>
        }
      />

      <Stats
        items={[
          { label: 'Summe', value: formatHM(week.creditedMs) },
          { label: 'Soll', value: formatHM(week.targetMs) },
          { label: 'Saldo', value: formatSigned(week.balanceMs), tone: weekTone(week, state) },
        ]}
      />

      <ul className="list">
        {week.days.map((d) => {
          const worked = d.creditedMs > 0
          return (
            <li key={d.day}>
              <button className={`row cols ${dayTone(d, dailyMs)}`} onClick={() => onOpenDay(d.day)}>
                <span className={d.day === today ? 'name today' : 'name'}>
                  <b>{weekday.format(noon(d.day)).replace('.', '')}</b> <span>{dayMonth.format(noon(d.day))}</span>
                </span>
                <span className="tag">{d.absence ? ABSENCE_LABEL[d.absence] : ''}</span>
                <span className="n">{worked ? formatHM(d.creditedMs) : '–'}</span>
                <span className="n">{worked ? formatSigned(d.creditedMs - dailyMs) : ''}</span>
              </button>
            </li>
          )
        })}
      </ul>
    </main>
  )
}
