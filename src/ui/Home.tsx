import { startTimer, stopTimer } from '../db'
import { absenceLabel, computeOverview, formatSigned, MIN, type Settings } from '../logic/rules'
import { dayKey, formatClock, formatHM, formatHMS } from '../logic/time'
import { Header } from './parts'
import type { Data } from './useData'

const dateFormat = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })
const shortDate = new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' })

/** Farbe für einen Saldo: Plus grün, Minus rot, null weiß */
export const tone = (ms: number) => (ms >= MIN ? 'pos' : ms <= -MIN ? 'neg' : '')

interface Props {
  data: Data
  settings: Settings
  now: number
}

export function Home({ data, settings, now }: Props) {
  const today = dayKey(now)
  const { today: day, week, totalBalanceMs } = computeOverview(data.blocks, data.days, settings, now)
  const running = data.blocks.find((b) => b.end === null) ?? null
  const progress = week.targetMs > 0 ? Math.min(1, week.totalMs / week.targetMs) : 1

  let note = day.holiday ?? absenceLabel(day) ?? ''
  if (running) {
    const date = running.day !== today ? `${shortDate.format(running.start)} ` : ''
    note = `Läuft seit ${date}${formatClock(running.start)}`
  }

  return (
    <main className="screen home">
      <Header title="Arbeitszeit-Tracker" />

      <section className="clock">
        <div className="date">{dateFormat.format(now)}</div>
        <div className="time">{formatHMS(day.blocksMs)}</div>
        <div className={running ? 'clock-note pos' : 'clock-note'}>{note}</div>
        <button
          className={running ? 'action stop' : 'action start'}
          onClick={() => (running ? stopTimer() : startTimer())}
        >
          {running ? 'Stopp' : 'Start'}
        </button>
      </section>

      <section className="cards">
        <div className="card">
          <div className="card-label">Diese Woche</div>
          <div className="card-value">
            {formatHM(week.totalMs)}
            <span className="of">von {formatHM(week.targetMs)}</span>
          </div>
          <div className="bar">
            <div style={{ width: `${progress * 100}%` }} />
          </div>
        </div>
        <div className="card">
          <div className="card-label">Gesamtsaldo</div>
          <div className={`card-value ${tone(totalBalanceMs)}`}>{formatSigned(totalBalanceMs)}</div>
        </div>
      </section>
    </main>
  )
}
