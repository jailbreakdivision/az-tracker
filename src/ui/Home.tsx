import { startTimer, stopTimer, togglePause } from '../db'
import { computeOverview, formatSigned, MIN, type Settings } from '../logic/rules'
import { blockMs, dayKey, formatClock, formatHM, formatHMS } from '../logic/time'
import { Header, LinkRow, SwitchRow } from './parts'
import type { Data } from './useData'

const dateFormat = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })
const shortDate = new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: 'numeric', month: 'numeric' })

/** Farbe für einen Saldo: Plus grün, Minus rot, null weiß */
export const tone = (ms: number) => (ms >= MIN ? 'pos' : ms <= -MIN ? 'neg' : '')

export const ABSENCE_LABEL = { urlaub: 'Urlaub', krank: 'Krank', feiertag: 'Feiertag' } as const

interface Props {
  data: Data
  settings: Settings
  now: number
  onEditDay: (day: string) => void
}

export function Home({ data, settings, now, onEditDay }: Props) {
  const today = dayKey(now)
  const o = computeOverview(data.blocks, data.days, settings, now)
  const todayBlocks = data.blocks.filter((b) => b.day === today).sort((a, b) => a.start - b.start)
  const running = data.blocks.find((b) => b.end === null) ?? null
  // Ein Timer, der an einem früheren Tag gestartet wurde und noch läuft
  const runningEarlier = running && running.day !== today ? running : null
  const progress = o.week.targetMs > 0 ? Math.min(1, o.week.creditedMs / o.week.targetMs) : 1

  let clockLabel = 'Heute'
  if (o.today.absence) clockLabel += ` · ${ABSENCE_LABEL[o.today.absence]}`
  if (runningEarlier) {
    clockLabel = `Läuft seit ${shortDate.format(runningEarlier.start)} ${formatClock(runningEarlier.start)} · ${formatHM(blockMs(runningEarlier, now))}`
  }

  return (
    <main className="screen">
      <Header
        title={dateFormat.format(now)}
        sub={running ? 'Timer läuft' : 'Timer gestoppt'}
        subTone={running ? 'pos' : ''}
      />

      <section className="stats hero">
        <div>
          <div className="label">Gesamtsaldo</div>
          <div className={`num ${tone(o.totalBalanceMs)}`}>{formatSigned(o.totalBalanceMs)}</div>
        </div>
        <div>
          <div className="label">Diese Woche</div>
          <div className="num">
            {formatHM(o.week.creditedMs)}
            <span className="of"> von {formatHM(o.week.targetMs)}</span>
          </div>
        </div>
        <div className="bar">
          <div style={{ width: `${progress * 100}%` }} />
        </div>
      </section>

      <section className="clock">
        <div className="label">{clockLabel}</div>
        <div className="time">{formatHMS(o.today.blocksMs)}</div>
      </section>

      <button
        className={running ? 'action stop' : 'action start'}
        onClick={() => (running ? stopTimer() : startTimer())}
      >
        {running ? 'Stopp' : 'Start'}
      </button>

      <SwitchRow
        label={`${settings.pauseMin} Min Pause abziehen`}
        on={o.today.pause}
        onToggle={() => togglePause(today)}
      />
      <div className="row">
        <span>Gewertet heute</span>
        <span className="value">{formatHM(o.today.creditedMs)}</span>
      </div>

      <section className="section">
        <div className="label">Blöcke heute</div>
        <ul className="list">
          {todayBlocks.map((b) => (
            <li key={b.id} className="row">
              <span>
                {formatClock(b.start)} – {b.end === null ? 'läuft' : formatClock(b.end)}
              </span>
              <span className="side">{formatHM(blockMs(b, now))}</span>
            </li>
          ))}
        </ul>
        <LinkRow label="Tag bearbeiten" onClick={() => onEditDay(today)} />
      </section>
    </main>
  )
}
