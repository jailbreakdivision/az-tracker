import { useState } from 'react'
import { toSettings } from '../db'
import { needsStopPrompt } from '../logic/edit'
import { mondayOf, monthOf } from '../logic/rules'
import { dayKey } from '../logic/time'
import { DayEditor } from './DayEditor'
import { Home } from './Home'
import { MonthView } from './MonthView'
import { SettingsView } from './SettingsView'
import { StopPrompt } from './StopPrompt'
import { useData } from './useData'
import { useNow } from './useNow'
import { WeekView } from './WeekView'

type Tab = 'home' | 'week' | 'month' | 'settings'

const TABS: { id: Tab; label: string }[] = [
  { id: 'home', label: 'Heute' },
  { id: 'week', label: 'Woche' },
  { id: 'month', label: 'Monat' },
  { id: 'settings', label: 'Einstellungen' },
]

export function App() {
  const now = useNow()
  const data = useData()
  const [tab, setTab] = useState<Tab>('home')
  const [week, setWeek] = useState<string | null>(null) // null = aktuelle Woche
  const [month, setMonth] = useState<string | null>(null) // null = aktueller Monat
  const [editDay, setEditDay] = useState<string | null>(null)
  // Nachfrage für diesen Block wurde mit "läuft noch" beantwortet
  const [keepRunningId, setKeepRunningId] = useState<number | null>(null)

  if (!data) return null

  const today = dayKey(now)
  const settings = toSettings(data.settings, today)
  const running = data.blocks.find((b) => b.end === null) ?? null
  const askStop = needsStopPrompt(running, now) && running!.id !== keepRunningId

  function selectTab(next: Tab) {
    // Erneutes Antippen eines Reiters springt zurück zur aktuellen Woche bzw. zum aktuellen Monat
    if (next === 'week' && (tab === 'week' || tab === 'home') && !editDay) setWeek(null)
    if (next === 'month' && tab === 'month' && !editDay) setMonth(null)
    setEditDay(null)
    setTab(next)
    window.scrollTo(0, 0)
  }

  let screen
  if (editDay) {
    screen = (
      <DayEditor
        data={data}
        settings={settings}
        now={now}
        day={editDay}
        onChangeDay={setEditDay}
        onBack={() => setEditDay(null)}
      />
    )
  } else if (tab === 'week') {
    screen = (
      <WeekView
        data={data}
        settings={settings}
        now={now}
        monday={week ?? mondayOf(today)}
        onChangeWeek={setWeek}
        onOpenDay={setEditDay}
      />
    )
  } else if (tab === 'month') {
    screen = (
      <MonthView
        data={data}
        settings={settings}
        now={now}
        month={month ?? monthOf(today)}
        onChangeMonth={setMonth}
        onOpenWeek={(monday) => {
          setWeek(monday)
          setTab('week')
          window.scrollTo(0, 0)
        }}
      />
    )
  } else if (tab === 'settings') {
    screen = <SettingsView settings={settings} now={now} />
  } else {
    screen = <Home data={data} settings={settings} now={now} onEditDay={setEditDay} />
  }

  return (
    <>
      {screen}
      <nav className="tabs">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={tab === t.id ? 'on' : ''}
            aria-current={tab === t.id ? 'page' : undefined}
            onClick={() => selectTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </nav>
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
