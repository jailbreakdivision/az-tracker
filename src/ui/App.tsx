import { useState } from 'react'
import { toSettings } from '../db'
import { needsStopPrompt } from '../logic/edit'
import { dayKey } from '../logic/time'
import { DayEditor } from './DayEditor'
import { Home } from './Home'
import { StopPrompt } from './StopPrompt'
import { useData } from './useData'
import { useNow } from './useNow'

type View = { name: 'home' } | { name: 'day'; day: string }

export function App() {
  const now = useNow()
  const data = useData()
  const [view, setView] = useState<View>({ name: 'home' })
  // Nachfrage für diesen Block wurde mit "läuft noch" beantwortet
  const [keepRunningId, setKeepRunningId] = useState<number | null>(null)

  if (!data) return null

  const today = dayKey(now)
  const settings = toSettings(data.settings, today)
  const running = data.blocks.find((b) => b.end === null) ?? null
  const askStop = needsStopPrompt(running, now) && running!.id !== keepRunningId

  return (
    <>
      {view.name === 'home' ? (
        <Home data={data} settings={settings} now={now} onEditDay={(day) => setView({ name: 'day', day })} />
      ) : (
        <DayEditor
          data={data}
          settings={settings}
          now={now}
          day={view.day}
          onChangeDay={(day) => setView({ name: 'day', day })}
          onBack={() => setView({ name: 'home' })}
        />
      )}
      {askStop && running && (
        <StopPrompt
          block={running}
          now={now}
          suggestedMs={settings.dailyMin * 60000}
          onKeepRunning={() => setKeepRunningId(running.id!)}
        />
      )}
    </>
  )
}
