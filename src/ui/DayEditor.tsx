import { addBlock, deleteBlock, setAbsence, togglePause, updateBlock } from '../db'
import { endsNextDay, hasOverlap, resolveEnd, timeOnDay } from '../logic/edit'
import { addDays, createCalculator, formatSigned, MIN, type DayInfo, type Settings } from '../logic/rules'
import { blockMs, dayKey, formatClock, formatHM, type Block } from '../logic/time'
import { tone } from './Home'
import type { Data } from './useData'

const titleFormat = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

const ABSENCES: { value: DayInfo['absence']; label: string }[] = [
  { value: null, label: 'Keine' },
  { value: 'urlaub', label: 'Urlaub' },
  { value: 'krank', label: 'Krank' },
  { value: 'feiertag', label: 'Feiertag' },
]

interface Props {
  data: Data
  settings: Settings
  now: number
  day: string
  onChangeDay: (day: string) => void
  onBack: () => void
}

export function DayEditor({ data, settings, now, day, onChangeDay, onBack }: Props) {
  const blocks = data.blocks.filter((b) => b.day === day).sort((a, b) => a.start - b.start)
  const summary = createCalculator(data.blocks, data.days, settings, now).day(day)
  const dailyMs = settings.dailyMin * MIN
  const deviation = summary.creditedMs - dailyMs
  const isToday = day === dayKey(now)

  function changeStart(b: Block, hhmm: string) {
    if (!hhmm || b.id == null) return
    const start = timeOnDay(day, hhmm)
    if (b.end === null) {
      // laufender Block: Start darf nicht in der Zukunft liegen
      if (start <= now) updateBlock(b.id, { start })
    } else {
      updateBlock(b.id, { start, end: resolveEnd(day, start, formatClock(b.end)) })
    }
  }

  function changeEnd(b: Block, hhmm: string) {
    if (!hhmm || b.id == null) return
    updateBlock(b.id, { end: resolveEnd(day, b.start, hhmm) })
  }

  function add() {
    // Vorschlag: eine Stunde im Anschluss an den letzten Block, sonst ab 8:00 Uhr
    const last = blocks[blocks.length - 1]
    const start = last?.end ?? timeOnDay(day, '08:00')
    const latest = timeOnDay(day, '23:59')
    const s = Math.min(start, latest)
    addBlock(day, s, Math.min(s + 60 * MIN, latest))
  }

  function remove(b: Block) {
    if (b.id != null && confirm('Diesen Block löschen?')) deleteBlock(b.id)
  }

  return (
    <main className="screen">
      <header className="nav">
        <button className="navbtn" onClick={onBack}>‹ Zurück</button>
        <span className="status">{isToday ? 'Heute' : ''}</span>
      </header>

      <section className="daynav">
        <button aria-label="Vorheriger Tag" onClick={() => onChangeDay(addDays(day, -1))}>‹</button>
        <label className="daytitle">
          {titleFormat.format(timeOnDay(day, '12:00'))}
          <input type="date" value={day} onChange={(e) => e.target.value && onChangeDay(e.target.value)} />
        </label>
        <button aria-label="Nächster Tag" onClick={() => onChangeDay(addDays(day, 1))}>›</button>
      </section>

      <section className="stats three">
        <div>
          <div className="label">Erfasst</div>
          <div className="mid">{formatHM(summary.blocksMs)}</div>
        </div>
        <div>
          <div className="label">Gewertet</div>
          <div className="mid">{formatHM(summary.creditedMs)}</div>
        </div>
        <div>
          <div className="label">Abweichung</div>
          <div className={`mid ${summary.creditedMs > 0 ? tone(deviation) : 'muted'}`}>
            {summary.creditedMs > 0 ? formatSigned(deviation) : '–'}
          </div>
        </div>
      </section>

      <section className="blocks">
        <div className="label">Blöcke</div>
        {blocks.length === 0 && <p className="empty">Keine Blöcke an diesem Tag.</p>}
        <ul>
          {blocks.map((b) => (
            <li key={b.id} className="row edit">
              <input
                type="time"
                aria-label="Start"
                value={formatClock(b.start)}
                onChange={(e) => changeStart(b, e.target.value)}
              />
              <span className="dash">–</span>
              {b.end === null ? (
                <span className="running">läuft</span>
              ) : (
                <input
                  type="time"
                  aria-label="Ende"
                  value={formatClock(b.end)}
                  onChange={(e) => changeEnd(b, e.target.value)}
                />
              )}
              <span className="dur">
                {endsNextDay(b) && <span className="plus">+1 Tag · </span>}
                {formatHM(blockMs(b, now))}
              </span>
              <button className="del" aria-label="Block löschen" onClick={() => remove(b)}>×</button>
            </li>
          ))}
        </ul>
        {hasOverlap(blocks, now) && <p className="warn">Blöcke überschneiden sich. Die Zeit wird doppelt gezählt.</p>}
        <button className="row link" onClick={add}>
          <span>Block hinzufügen</span>
          <span className="chev">+</span>
        </button>
      </section>

      <section className="blocks">
        <div className="label">Pause</div>
        <button className="row toggle" role="switch" aria-checked={summary.pause} onClick={() => togglePause(day)}>
          <span>{settings.pauseMin} Min Pause abziehen</span>
          <span className={summary.pause ? 'switch on' : 'switch'} />
        </button>
      </section>

      <section className="blocks">
        <div className="label">Abwesenheit</div>
        <div className="segment">
          {ABSENCES.map((a) => (
            <button
              key={a.label}
              className={summary.absence === a.value ? 'on' : ''}
              aria-pressed={summary.absence === a.value}
              onClick={() => setAbsence(day, a.value)}
            >
              {a.label}
            </button>
          ))}
        </div>
        {summary.absence && (
          <p className="empty">Senkt das Wochen-Soll um {formatHM(dailyMs)} Stunden.</p>
        )}
      </section>
    </main>
  )
}
