import { addBlock, deleteBlock, setAbsence, togglePause, updateBlock } from '../db'
import { endsNextDay, hasOverlap, resolveEnd, timeOnDay } from '../logic/edit'
import { addDays, createCalculator, formatSigned, MIN, type DayInfo, type Settings } from '../logic/rules'
import { blockMs, dayKey, formatClock, formatHM, type Block } from '../logic/time'
import { tone } from './Home'
import { Header, Icon, IconButton, LinkRow, Stats, SwitchRow } from './parts'
import type { Data } from './useData'

const titleFormat = new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: 'numeric', month: 'short' })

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
  onAddAbsence: () => void
}

export function DayEditor({ data, settings, now, day, onChangeDay, onBack, onAddAbsence }: Props) {
  const blocks = data.blocks.filter((b) => b.day === day).sort((a, b) => a.start - b.start)
  const summary = createCalculator(data.blocks, data.days, settings, now).day(day)
  const dailyMs = settings.dailyMin * MIN
  const deviation = summary.creditedMs - dailyMs
  const worked = summary.creditedMs > 0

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
    if (b.id != null && confirm('Diesen Block löschen?')) deleteBlock(b.id)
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
        sub={day === dayKey(now) ? 'Heute' : day.slice(0, 4)}
        right={
          <>
            <IconButton label="Vorheriger Tag" onClick={() => onChangeDay(addDays(day, -1))}>{Icon.prev}</IconButton>
            <IconButton label="Nächster Tag" onClick={() => onChangeDay(addDays(day, 1))}>{Icon.next}</IconButton>
          </>
        }
      />

      <Stats
        items={[
          { label: 'Erfasst', value: formatHM(summary.blocksMs) },
          { label: 'Gewertet', value: formatHM(summary.creditedMs) },
          {
            label: 'Abweichung',
            value: worked ? formatSigned(deviation) : '–',
            tone: worked ? tone(deviation) : 'muted',
          },
        ]}
      />

      <section className="section">
        <div className="label">Blöcke</div>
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
              <button className="del" aria-label="Block löschen" onClick={() => remove(b)}>{Icon.close}</button>
            </li>
          ))}
        </ul>
        <LinkRow label="Block hinzufügen" onClick={add} icon={Icon.plus} />
        <p className="info bad">
          {hasOverlap(blocks, now) ? 'Blöcke überschneiden sich. Die Zeit wird doppelt gezählt.' : ''}
        </p>
      </section>

      <section className="section">
        <div className="label">Pause</div>
        <SwitchRow
          label={`${settings.pauseMin} Min Pause abziehen`}
          on={summary.pause}
          onToggle={() => togglePause(day)}
        />
      </section>

      <section className="section">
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
        <LinkRow label="Mehrere Tage eintragen" onClick={onAddAbsence} icon={Icon.plus} />
      </section>
    </main>
  )
}
