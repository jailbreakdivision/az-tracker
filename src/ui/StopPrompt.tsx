import { useState } from 'react'
import { deleteBlock, updateBlock } from '../db'
import { fromLocalInput, toLocalInput } from '../logic/edit'
import { formatClock, formatHM, type Block } from '../logic/time'

const dateFormat = new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })

interface Props {
  block: Block
  now: number
  /** Vorschlag für die Dauer (Tagesrichtwert) */
  suggestedMs: number
  onKeepRunning: () => void
}

/** Regel 10: Nachfrage nach der richtigen Endzeit, wenn das Stoppen vergessen wurde */
export function StopPrompt({ block, now, suggestedMs, onKeepRunning }: Props) {
  const [value, setValue] = useState(() => toLocalInput(Math.min(block.start + suggestedMs, now)))
  const end = value ? fromLocalInput(value) : NaN
  const valid = end > block.start && end <= now

  function save() {
    if (valid && block.id != null) updateBlock(block.id, { end })
  }

  function remove() {
    if (block.id != null && confirm('Diesen Block löschen?')) deleteBlock(block.id)
  }

  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-labelledby="stop-title">
      <div className="sheet">
        <h2 id="stop-title">Timer nicht gestoppt?</h2>
        <p>
          Der Timer läuft seit {dateFormat.format(block.start)}, {formatClock(block.start)} Uhr.
          Wann hast du aufgehört?
        </p>
        <input
          className="wide"
          type="datetime-local"
          aria-label="Endzeit"
          value={value}
          min={toLocalInput(block.start)}
          max={toLocalInput(now)}
          onChange={(e) => setValue(e.target.value)}
        />
        <p className={valid ? 'info' : 'info bad'}>
          {valid
            ? `Dauer: ${formatHM(end - block.start)}`
            : 'Die Endzeit muss nach dem Start und darf nicht in der Zukunft liegen.'}
        </p>
        <button className="action start" disabled={!valid} onClick={save}>Endzeit speichern</button>
        <button className="plain" onClick={onKeepRunning}>Timer läuft noch</button>
        <button className="plain danger" onClick={remove}>Block löschen</button>
      </div>
    </div>
  )
}
