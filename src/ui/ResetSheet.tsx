import { useState } from 'react'
import { resetTracking } from '../db'
import { timeOnDay } from '../logic/edit'
import { addDays, isWorkday, mondayOf } from '../logic/rules'
import { Segment, Sheet } from './parts'

const dateFormat = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'long' })

/** Rückfrage vor dem Zurücksetzen, mit Auswahl, ab welcher Woche neu gezählt wird */
export function ResetSheet({ today, onClose }: { today: string; onClose: () => void }) {
  const thisWeek = mondayOf(today)
  const nextWeek = addDays(thisWeek, 7)
  // Ab Freitag ist die Arbeitswoche vorbei, dann ist die nächste Woche der sinnvolle Start
  const [start, setStart] = useState(isWorkday(today) ? thisWeek : nextWeek)

  async function reset() {
    await resetTracking(start)
    onClose()
  }

  return (
    <Sheet title="Tracking zurücksetzen?">
      <p>
        Alle Arbeitszeiten, Pausen, Urlaube, Krankheitstage und der Anfangssaldo werden gelöscht. Das lässt sich nicht
        rückgängig machen.
      </p>
      <div className="field-label">Neu zählen ab</div>
      <Segment
        options={[
          { value: thisWeek, label: 'Diese Woche' },
          { value: nextWeek, label: 'Nächste Woche' },
        ]}
        value={start}
        onChange={setStart}
      />
      <p className="info">Der Gesamtsaldo startet bei 0:00 und zählt ab Montag, {dateFormat.format(timeOnDay(start, '12:00'))}.</p>
      <button className="action danger" onClick={reset}>Alles löschen</button>
      <button className="plain" onClick={onClose}>Abbrechen</button>
    </Sheet>
  )
}
