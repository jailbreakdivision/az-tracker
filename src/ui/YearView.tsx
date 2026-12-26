import { timeOnDay } from '../logic/edit'
import { createCalculator, formatSigned, monthOf, yearSummary, type Settings } from '../logic/rules'
import { dayKey, formatHM } from '../logic/time'
import { tone } from './Home'
import { Header, Icon, IconButton, SumRow } from './parts'
import type { Data } from './useData'

const monthName = new Intl.DateTimeFormat('de-DE', { month: 'long' })

interface Props {
  data: Data
  settings: Settings
  now: number
  year: number
  onChangeYear: (year: number) => void
  onOpenMonth: (month: string) => void
}

/** Plus und Minus aller Monate eines Jahres, gerechnet mit abgeschlossenen Wochen */
export function YearView({ data, settings, now, year, onChangeYear, onOpenMonth }: Props) {
  const today = dayKey(now)
  const calc = createCalculator(data.blocks, data.days, settings, now)
  const months = yearSummary(calc, year, today, settings.startDay)
  const balance = months.reduce((n, m) => n + m.balanceMs, 0)

  return (
    <main className="screen year">
      <Header
        left={<IconButton label="Vorheriges Jahr" onClick={() => onChangeYear(year - 1)}>{Icon.prev}</IconButton>}
        title={year}
        right={<IconButton label="Nächstes Jahr" onClick={() => onChangeYear(year + 1)}>{Icon.next}</IconButton>}
      />

      <ul className="list top">
        {months.map((m) => {
          const empty = m.doneWeeks === 0
          return (
            <li key={m.month}>
              <button className="row entry" onClick={() => onOpenMonth(m.month)}>
                <span className={m.month === monthOf(today) ? 'name today' : 'name'}>
                  {monthName.format(timeOnDay(`${m.month}-01`, '12:00'))}
                </span>
                <span className="tag" />
                <span className="amount neutral">{empty ? '' : formatHM(m.totalMs)}</span>
                <span className={`amount balance ${empty ? 'neutral' : tone(m.balanceMs)}`}>
                  {empty ? '–' : formatSigned(m.balanceMs)}
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      <section className="sums">
        <SumRow result label={`Saldo ${year}`} value={formatSigned(balance)} tone={tone(balance)} />
      </section>
    </main>
  )
}
