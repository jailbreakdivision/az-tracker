import { useLiveQuery } from 'dexie-react-hooks'
import { db, startTimer, stopTimer } from '../db'
import { blockMs, dayKey, formatClock, formatHM, formatHMS, sumMs } from '../logic/time'
import { useNow } from './useNow'

const dateFormat = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })
const shortDate = new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' })

export function App() {
  const now = useNow()
  const today = dayKey(now)

  const todayBlocks = useLiveQuery(() => db.blocks.where('day').equals(today).sortBy('start'), [today])
  const running = useLiveQuery(async () => (await db.blocks.toArray()).find((b) => b.end === null) ?? null, [])

  if (todayBlocks === undefined || running === undefined) return null

  // Ein Timer, der an einem früheren Tag gestartet wurde und noch läuft
  const runningEarlier = running && running.day !== today ? running : null
  const totalMs = sumMs(todayBlocks, now)

  return (
    <main className="screen">
      <header className="head">
        <span className="date">{dateFormat.format(now)}</span>
        <span className={running ? 'status on' : 'status'}>{running ? 'Läuft' : 'Gestoppt'}</span>
      </header>

      <section className="clock">
        <div className="label">Heute</div>
        <div className="time">{formatHMS(totalMs)}</div>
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

      <section className="blocks">
        <div className="label">Blöcke heute</div>
        {todayBlocks.length === 0 ? (
          <p className="empty">Noch keine Zeit erfasst.</p>
        ) : (
          <ul>
            {todayBlocks.map((b) => (
              <li key={b.id}>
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
