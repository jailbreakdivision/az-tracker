import { useState } from 'react'
import { Icon } from './parts'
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
import { YearView } from './YearView'

type Tab = 'home' | 'week' | 'month' | 'year' | 'settings'

const TABS = [
  { id: 'home', label: 'Heute', icon: Icon.clock },
  { id: 'week', label: 'Woche', icon: Icon.week },
  { id: 'month', label: 'Monat', icon: Icon.month },
  { id: 'year', label: 'Jahr', icon: Icon.year },
  { id: 'settings', label: 'Einstellungen', icon: Icon.settings },
] as const

export function App() {
  const now = useNow()
  const data = useData()
  const [tab, setTab] = useState<Tab>('home')
  const [week, setWeek] = useState<string | null>(null) // null = aktuelle Woche
  const [month, setMonth] = useState<string | null>(null) // null = aktueller Monat
  const [year, setYear] = useState<number | null>(null) // null = aktuelles Jahr
  const [editDay, setEditDay] = useState<string | null>(null)
  // Nachfrage für diesen Block wurde mit "läuft noch" beantwortet
  const [keepRunningId, setKeepRunningId] = useState<number | null>(null)

  if (!data) return null

  const today = dayKey(now)
  const settings = toSettings(data.settings, today)
  const running = data.blocks.find((b) => b.end === null) ?? null
  const askStop = needsStopPrompt(running, now) && running!.id !== keepRunningId

  function selectTab(next: Tab) {
    // Erneutes Antippen eines Reiters springt zurück zur aktuellen Woche, zum aktuellen Monat oder Jahr
    if (next === 'week' && (tab === 'week' || tab === 'home') && !editDay) setWeek(null)
    if (next === 'month' && tab === 'month' && !editDay) setMonth(null)
    if (next === 'year' && tab === 'year' && !editDay) setYear(null)
    setEditDay(null)
    setTab(next)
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
        }}
      />
    )
  } else if (tab === 'year') {
    screen = (
      <YearView
        data={data}
        settings={settings}
        now={now}
        year={year ?? Number(today.slice(0, 4))}
        onChangeYear={setYear}
        onOpenMonth={(m) => {
          setMonth(m)
          setTab('month')
        }}
      />
    )
  } else if (tab === 'settings') {
    screen = <SettingsView data={data} settings={settings} now={now} />
  } else {
    screen = <Home data={data} settings={settings} now={now} />
  }

  return (
    <>
      {/* Der Schlüssel sorgt dafür, dass jede Seite oben beginnt */}
      <div className="scroll" key={editDay ? 'day' : tab}>
        {screen}
      </div>
      <nav className="tabs">
        {TABS.map((t) => (
          <button
            key={t.id}
            className={tab === t.id ? 'on' : ''}
            aria-current={tab === t.id ? 'page' : undefined}
            onClick={() => selectTab(t.id)}
          >
            {t.icon}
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
