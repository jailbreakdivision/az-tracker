import { useEffect, useRef, useState } from 'react'
import { exportBackup, importBackup, isStoragePersistent, requestPersistentStorage, setSetting } from '../db'
import { backupFileName, parseBackup, parseDuration } from '../logic/backup'
import { formatSigned, MIN, type Settings } from '../logic/rules'
import { dayKey, formatHM } from '../logic/time'

declare const __BUILD__: string

const buildFormat = new Intl.DateTimeFormat('de-DE', { dateStyle: 'short', timeStyle: 'short' })

/** Textfeld, das erst beim Verlassen speichert und ungültige Eingaben rot markiert */
function Field(props: {
  label: string
  hint?: string
  value: string
  parse: (text: string) => number | null
  onSave: (value: number) => void
  inputMode?: 'text' | 'numeric'
}) {
  const [text, setText] = useState(props.value)
  const [focused, setFocused] = useState(false)
  useEffect(() => {
    if (!focused) setText(props.value)
  }, [props.value, focused])
  const bad = props.parse(text) === null

  return (
    <label className="row field">
      <span className="text">
        {props.label}
        {props.hint && <small>{props.hint}</small>}
      </span>
      <input
        type="text"
        inputMode={props.inputMode ?? 'text'}
        autoComplete="off"
        className={bad ? 'bad' : ''}
        value={text}
        onFocus={(e) => {
          setFocused(true)
          e.target.select()
        }}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          setFocused(false)
          const v = props.parse(text)
          if (v === null) setText(props.value)
          else props.onSave(v)
        }}
        onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
      />
    </label>
  )
}

interface Props {
  settings: Settings
  now: number
}

export function SettingsView({ settings, now }: Props) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null)
  const [persistent, setPersistent] = useState<boolean | null>(null)

  useEffect(() => {
    requestPersistentStorage().then(isStoragePersistent).then(setPersistent)
  }, [])

  async function doExport() {
    setMessage(null)
    try {
      const backup = await exportBackup()
      const name = backupFileName(dayKey(now))
      const json = JSON.stringify(backup, null, 2)
      const file = new File([json], name, { type: 'application/json' })
      // Auf dem iPhone: Teilen-Menü, dort "In Dateien sichern"
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] })
      } else {
        const url = URL.createObjectURL(file)
        const a = document.createElement('a')
        a.href = url
        a.download = name
        a.click()
        setTimeout(() => URL.revokeObjectURL(url), 10000)
      }
      setMessage({ text: `Backup erstellt: ${backup.blocks.length} Blöcke, ${backup.days.length} Tage.` })
    } catch (e) {
      // Abbrechen im Teilen-Menü ist kein Fehler
      if ((e as Error).name !== 'AbortError') setMessage({ text: 'Export fehlgeschlagen.', bad: true })
    }
  }

  async function doImport(file: File | undefined) {
    if (!file) return
    setMessage(null)
    try {
      const backup = parseBackup(await file.text())
      const ok = confirm(
        `Backup mit ${backup.blocks.length} Blöcken und ${backup.days.length} Tagen einspielen?\n\n` +
          'Alle aktuellen Daten in der App werden dadurch ersetzt.',
      )
      if (!ok) return
      await importBackup(backup)
      setMessage({ text: 'Backup eingespielt.' })
    } catch (e) {
      setMessage({ text: (e as Error).message || 'Import fehlgeschlagen.', bad: true })
    } finally {
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  return (
    <main className="screen">
      <h1 className="title">Einstellungen</h1>

      <section className="blocks">
        <div className="label">Arbeitszeit</div>
        <Field
          label="Wochenstunden"
          hint="Soll pro Woche, gilt für alle Wochen"
          value={formatHM(settings.weeklyMin * MIN)}
          parse={(t) => {
            const v = parseDuration(t)
            return v !== null && v <= 168 * 60 ? v : null
          }}
          onSave={(v) => setSetting('weeklyMin', v)}
        />
        <Field
          label="Pausenlänge"
          hint="in Minuten"
          inputMode="numeric"
          value={String(settings.pauseMin)}
          parse={(t) => (/^\d{1,3}$/.test(t.trim()) && Number(t) <= 240 ? Number(t) : null)}
          onSave={(v) => setSetting('pauseMin', v)}
        />
      </section>

      <section className="blocks">
        <div className="label">Gesamtsaldo</div>
        <label className="row field">
          <span className="text">
            Startdatum
            <small>Ab dieser Woche wird gezählt</small>
          </span>
          <input
            type="date"
            value={settings.startDay}
            onChange={(e) => e.target.value && setSetting('startDay', e.target.value)}
          />
        </label>
        <Field
          label="Anfangssaldo"
          hint="z. B. 12:30 oder -4:15"
          value={formatSigned(settings.initialMin * MIN)}
          parse={(t) => parseDuration(t, true)}
          onSave={(v) => setSetting('initialMin', v)}
        />
      </section>

      <section className="blocks">
        <div className="label">Backup</div>
        <button className="row link" onClick={doExport}>
          <span>Backup exportieren</span>
          <span className="chev">›</span>
        </button>
        <button className="row link" onClick={() => fileInput.current?.click()}>
          <span>Backup importieren</span>
          <span className="chev">›</span>
        </button>
        <input
          ref={fileInput}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(e) => doImport(e.target.files?.[0])}
        />
        {message && <p className={message.bad ? 'msg bad' : 'msg'}>{message.text}</p>}
        <div className="row">
          <span>Dauerhafter Speicher</span>
          <span className="dur">
            {persistent === null ? 'unbekannt' : persistent ? 'zugesichert' : 'nicht zugesichert'}
          </span>
        </div>
      </section>

      <p className="build">Version vom {buildFormat.format(new Date(__BUILD__))}</p>
    </main>
  )
}
