// Gemeinsame Bausteine, damit alle Seiten gleich aufgebaut sind.

import type { ReactNode } from 'react'

const svg = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

export const Icon = {
  clock: (
    <svg {...svg}><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3.2 2" /></svg>
  ),
  week: (
    <svg {...svg}><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4M7.5 15.2h9" /></svg>
  ),
  month: (
    <svg {...svg}>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4" />
      <path strokeWidth="2.2" d="M8 13.6h.01M12 13.6h.01M16 13.6h.01M8 17h.01M12 17h.01M16 17h.01" />
    </svg>
  ),
  settings: (
    <svg {...svg}><path d="M4 7.5h9M19 7.5h1M4 16.5h1M11 16.5h9" /><circle cx="16" cy="7.5" r="2.5" /><circle cx="8" cy="16.5" r="2.5" /></svg>
  ),
  prev: <svg {...svg}><path d="M14.5 6l-6 6 6 6" /></svg>,
  next: <svg {...svg}><path d="M9.5 6l6 6-6 6" /></svg>,
  close: <svg {...svg}><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" /></svg>,
  plus: <svg {...svg}><path d="M12 5.5v13M5.5 12h13" /></svg>,
}

export function IconButton(props: { label: string; onClick: () => void; children: ReactNode }) {
  return (
    <button className="ib" aria-label={props.label} onClick={props.onClick}>
      {props.children}
    </button>
  )
}

/** Kopfzeile: auf jeder Seite gleich hoch, Titel immer mittig */
export function Header(props: { left?: ReactNode; right?: ReactNode; title: ReactNode; sub?: ReactNode; subTone?: string }) {
  return (
    <header className="header">
      <div className="h-side">{props.left}</div>
      <div className="h-title">
        <div className="h-main">{props.title}</div>
        <div className={`h-sub ${props.subTone ?? ''}`}>{props.sub ?? '\u00a0'}</div>
      </div>
      <div className="h-side end">{props.right}</div>
    </header>
  )
}

/** Auswahl aus wenigen Möglichkeiten nebeneinander */
export function Segment<T extends string | number | null>(props: {
  options: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}) {
  return (
    <div className="segment">
      {props.options.map((o) => (
        <button
          key={o.label}
          className={props.value === o.value ? 'on' : ''}
          aria-pressed={props.value === o.value}
          onClick={() => props.onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export const PAUSE_OPTIONS = [
  { value: 0, label: 'Keine' },
  { value: 15, label: '15' },
  { value: 30, label: '30' },
  { value: 45, label: '45' },
  { value: 60, label: '60' },
]

/** Fenster, das von unten hereinkommt */
export function Sheet(props: { title: string; children: ReactNode }) {
  return (
    <div className="overlay" role="dialog" aria-modal="true" aria-label={props.title}>
      <div className="sheet">
        <h2>{props.title}</h2>
        {props.children}
      </div>
    </div>
  )
}

/** Zeile einer Rechnung */
export function SumRow(props: { label: string; value: string; tone?: string; result?: boolean }) {
  return (
    <div className={props.result ? 'sum result' : 'sum'}>
      <span>{props.label}</span>
      <span className={props.tone ?? ''}>{props.value}</span>
    </div>
  )
}

/** Zeile zum Antippen mit Symbol rechts */
export function LinkRow(props: { label: string; onClick: () => void; icon?: ReactNode }) {
  return (
    <button className="row link" onClick={props.onClick}>
      <span>{props.label}</span>
      <span className="row-icon">{props.icon ?? Icon.next}</span>
    </button>
  )
}
