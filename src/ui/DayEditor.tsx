import { addBlock, deleteBlock, setAbsenceRange, setPause, updateBlock } from '../db'
import { endsNextDay, hasOverlap, resolveEnd, timeOnDay } from '../logic/edit'
import { absenceLabel, addDays, createCalculator, MIN, type DayInfo, type Settings } from '../logic/rules'
import { blockMs, dayKey, formatClock, formatHM, type Block } from '../logic/time'
import { Header, Icon, IconButton, LinkRow, PAUSE_OPTIONS, Segment, SumRow } from './parts'
import type { Data } from './useData'

const titleFormat = new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: 'numeric', month: 'short' })

const ABSENCES: { value: DayInfo['absence']; label: string }[] = [
  { value: null, label: 'Keine' },
  { value: 'urlaub', label: 'Urlaub' },
  { value: 'krank', label: 'Krank' },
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
    const latest = timeOnDay(day, '23:59')
    const start = Math.min(last?.end ?? timeOnDay(day, '08:00'), latest)
    addBlock(day, start, Math.min(start + 60 * MIN, latest))
  }

  function remove(b: Block) {
    if (b.id != null && confirm('Diese Zeit löschen?')) deleteBlock(b.id)
  }

  return (
    <main className="screen">
      <Header
        left={<IconButton label="Schließen" onClick={onBack}>{Icon.close}</IconButton>}
        title={
          <label>
            {titleFormat.format(timeOnDay(day, '12:00'))}
            <input type="date" value={day} onChange={(e) => e.target.value && onChangeDay(e.target.value)} />
          </label>
        }
        sub={summary.holiday ?? (day === dayKey(now) ? 'Heute' : day.slice(0, 4))}
        right={
          <>
            <IconButton label="Vorheriger Tag" onClick={() => onChangeDay(addDays(day, -1))}>{Icon.prev}</IconButton>
            <IconButton label="Nächster Tag" onClick={() => onChangeDay(addDays(day, 1))}>{Icon.next}</IconButton>
          </>
        }
      />

      <section className="section">
        <div className="label">Arbeitszeiten</div>
        <ul className="list">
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
                {endsNextDay(b) && <small>+1 Tag · </small>}
                {formatHM(blockMs(b, now))}
              </span>
              <button className="del" aria-label="Zeit löschen" onClick={() => remove(b)}>{Icon.close}</button>
            </li>
          ))}
        </ul>
        <LinkRow label="Zeit hinzufügen" onClick={add} icon={Icon.plus} />
        <p className="info bad">
          {hasOverlap(blocks, now) ? 'Zeiten überschneiden sich und werden doppelt gezählt.' : ''}
        </p>
      </section>

      <section className="section">
        <div className="label">Pause in Minuten</div>
        <Segment options={PAUSE_OPTIONS} value={summary.pauseMin} onChange={(v) => setPause(day, v)} />
      </section>

      <section className="section">
        <div className="label">Abwesenheit</div>
        <Segment options={ABSENCES} value={summary.absence} onChange={(v) => setAbsenceRange([day], v)} />
      </section>

      <section className="sums">
        <SumRow label="Erfasst" value={formatHM(summary.blocksMs)} />
        <SumRow label="Pause" value={`− ${formatHM(summary.pauseMin * MIN)}`} />
        {(summary.holiday || summary.absence) && (
          <SumRow label={absenceLabel(summary)!} value={`+ ${formatHM(summary.creditMs)}`} />
        )}
        <SumRow result label="Gewertet" value={formatHM(summary.totalMs)} />
      </section>
      <p className="info">Auf Viertelstunden gerundet.</p>
    </main>
  )
}
