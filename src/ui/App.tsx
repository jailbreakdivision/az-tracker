import { useLiveQuery } from 'dexie-react-hooks'
import { db, startTimer, stopTimer, togglePause, toSettings } from '../db'
import { computeOverview, formatSigned, MIN } from '../logic/rules'
import { blockMs, dayKey, formatClock, formatHM, formatHMS } from '../logic/time'
import { useNow } from './useNow'

const dateFormat = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })
const shortDate = new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' })

/** Farbe für einen Saldo: Plus grün, Minus rot, null weiß */
const tone = (ms: number) => (ms >= MIN ? 'pos' : ms <= -MIN ? 'neg' : '')

export function App() {
  const now = useNow()
  const today = dayKey(now)

  const data = useLiveQuery(async () => {
    const [blocks, days, settings] = await Promise.all([
      db.blocks.toArray(),
      db.days.toArray(),
      db.settings.toArray(),
    ])
    return { blocks, days, settings }
  }, [])

  if (!data) return null

  const settings = toSettings(data.settings, today)
  const o = computeOverview(data.blocks, data.days, settings, now)
  const todayBlocks = data.blocks.filter((b) => b.day === today).sort((a, b) => a.start - b.start)
  const running = data.blocks.find((b) => b.end === null) ?? null
  // Ein Timer, der an einem früheren Tag gestartet wurde und noch läuft
  const runningEarlier = running && running.day !== today ? running : null
  const progress = o.week.targetMs > 0 ? Math.min(1, o.week.creditedMs / o.week.targetMs) : 1

  return (
    <main className="screen">
      <header className="head">
        <span className="date">{dateFormat.format(now)}</span>
        <span className={running ? 'status on' : 'status'}>{running ? 'Läuft' : 'Gestoppt'}</span>
      </header>

      <section className="stats">
        <div className="stat">
          <div className="label">Gesamtsaldo</div>
          <div className={`big ${tone(o.totalBalanceMs)}`}>{formatSigned(o.totalBalanceMs)}</div>
        </div>
        <div className="stat right">
          <div className="label">Diese Woche</div>
          <div className="big">
            {formatHM(o.week.creditedMs)}
            <span className="of"> von {formatHM(o.week.targetMs)}</span>
          </div>
        </div>
        <div className="bar">
          <div style={{ width: `${progress * 100}%` }} />
        </div>
      </section>

      <section className="clock">
        <div className="label">Heute</div>
        <div className="time">{formatHMS(o.today.blocksMs)}</div>
        {runningEarlier && (
          <div className="hint">
            Timer läuft seit {shortDate.format(runningEarlier.start)}, {formatClock(runningEarlier.start)} Uhr
            {' · '}
            {formatHM(blockMs(runningEarlier, now))}
          </div>
        )}
      </section>

      <button
        className={running ? 'action stop' : 'action start'}
        onClick={() => (running ? stopTimer() : startTimer())}
      >
        {running ? 'Stopp' : 'Start'}
      </button>

      <button
        className="row toggle"
        role="switch"
        aria-checked={o.today.pause}
        onClick={() => togglePause(today)}
      >
        <span>{settings.pauseMin} Min Pause abziehen</span>
        <span className={o.today.pause ? 'switch on' : 'switch'} />
      </button>
      <div className="row">
        <span>Gewertet heute</span>
        <span className="value">{formatHM(o.today.creditedMs)}</span>
      </div>

      <section className="blocks">
        <div className="label">Blöcke heute</div>
        {todayBlocks.length === 0 ? (
          <p className="empty">Noch keine Zeit erfasst.</p>
        ) : (
          <ul>
            {todayBlocks.map((b) => (
              <li key={b.id} className="row">
                <span>
                  {formatClock(b.start)} – {b.end === null ? 'läuft' : formatClock(b.end)}
                </span>
                <span className="dur">{formatHM(blockMs(b, now))}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  )
}
