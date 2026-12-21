// Fachliche Regeln: Viertelstunden-Rundung, Wochen-Soll, Wochensaldo, Gesamtsaldo.
// Reine Rechenfunktionen, vollständig durch Tests abgesichert.

import { blockMs, dayKey, type Block } from './time'

export const MIN = 60000
const QUARTER = 15 * MIN

export interface DayInfo {
  day: string
  /** Pause abziehen an/aus */
  pause: boolean
  absence: 'urlaub' | 'krank' | 'feiertag' | null
}

export interface Settings {
  /** Wochen-Soll in Minuten (Standard 32 Stunden) */
  weeklyMin: number
  /** Tagesrichtwert in Minuten (Standard 8 Stunden) */
  dailyMin: number
  /** Länge der Pause in Minuten */
  pauseMin: number
  /** Erster Tag, ab dem der Gesamtsaldo zählt ("JJJJ-MM-TT") */
  startDay: string
  /** Anfangssaldo in Minuten (kann negativ sein) */
  initialMin: number
}

export const DEFAULTS: Omit<Settings, 'startDay'> = {
  weeklyMin: 32 * 60,
  dailyMin: 8 * 60,
  pauseMin: 30,
  initialMin: 0,
}

// ---------- Kalender ----------

function parseDay(day: string): Date {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d, 12) // mittags, damit die Zeitumstellung nichts verschiebt
}

export function addDays(day: string, n: number): string {
  const d = parseDay(day)
  d.setDate(d.getDate() + n)
  return dayKey(d)
}

/** Montag der Woche, in der der Tag liegt */
export function mondayOf(day: string): string {
  const d = parseDay(day)
  return addDays(day, -((d.getDay() + 6) % 7))
}

/** Die sieben Tage einer Woche, beginnend am Montag */
export function weekDays(monday: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDays(monday, i))
}

// ---------- Tagesregeln ----------

/** Ist-Zeit eines Tages: Summe der Blöcke, bei aktivierter Pause abzüglich der Pause. Nie negativ. */
export function dayActualMs(blocksMs: number, pauseOn: boolean, pauseMs: number): number {
  return Math.max(0, blocksMs - (pauseOn ? pauseMs : 0))
}

/**
 * Viertelstunden-Regel: Die Abweichung vom Tagesrichtwert wird in
 * 15-Minuten-Schritten Richtung null gerundet.
 * Ein Tag ohne Arbeitszeit bleibt bei 0.
 */
export function creditedMs(actualMs: number, dailyMs: number): number {
  if (actualMs <= 0) return 0
  const deviation = actualMs - dailyMs
  return dailyMs + Math.trunc(deviation / QUARTER) * QUARTER
}

// ---------- Wochenregeln ----------

/** Wochen-Soll: jeder Abwesenheitstag senkt es um den Tagesrichtwert, höchstens bis 0 */
export function weekTargetMs(weeklyMs: number, absenceDays: number, dailyMs: number): number {
  return Math.max(0, weeklyMs - absenceDays * dailyMs)
}

export interface DaySummary {
  day: string
  blocksMs: number
  actualMs: number
  creditedMs: number
  pause: boolean
  absence: DayInfo['absence']
}

export interface WeekSummary {
  monday: string
  days: DaySummary[]
  creditedMs: number
  targetMs: number
  balanceMs: number
}

export interface Overview {
  today: DaySummary
  week: WeekSummary
  /** Anfangssaldo plus Salden aller abgeschlossenen Wochen seit dem Startdatum */
  totalBalanceMs: number
}

/** Bereitet die Daten so auf, dass Tage und Wochen schnell berechnet werden können */
export function createCalculator(blocks: Block[], days: DayInfo[], s: Settings, now: number) {
  const dailyMs = s.dailyMin * MIN
  const blocksByDay = new Map<string, number>()
  for (const b of blocks) blocksByDay.set(b.day, (blocksByDay.get(b.day) ?? 0) + blockMs(b, now))
  const infoByDay = new Map(days.map((d) => [d.day, d]))

  function day(key: string): DaySummary {
    const info = infoByDay.get(key)
    const blocksMs = blocksByDay.get(key) ?? 0
    const actualMs = dayActualMs(blocksMs, info?.pause ?? false, s.pauseMin * MIN)
    return {
      day: key,
      blocksMs,
      actualMs,
      creditedMs: creditedMs(actualMs, dailyMs),
      pause: info?.pause ?? false,
      absence: info?.absence ?? null,
    }
  }

  function week(monday: string): WeekSummary {
    const ds = weekDays(monday).map(day)
    const credited = ds.reduce((sum, d) => sum + d.creditedMs, 0)
    const target = weekTargetMs(s.weeklyMin * MIN, ds.filter((d) => d.absence).length, dailyMs)
    return { monday, days: ds, creditedMs: credited, targetMs: target, balanceMs: credited - target }
  }

  /** Gesamtsaldo: nur Wochen, deren Sonntag vor "heute" liegt. Die Woche des Startdatums zählt ganz. */
  function totalBalanceMs(today: string): number {
    let total = s.initialMin * MIN
    for (let m = mondayOf(s.startDay); addDays(m, 6) < today; m = addDays(m, 7)) {
      total += week(m).balanceMs
    }
    return total
  }

  return { day, week, totalBalanceMs }
}

export function computeOverview(blocks: Block[], days: DayInfo[], s: Settings, now: number): Overview {
  const calc = createCalculator(blocks, days, s, now)
  const today = dayKey(now)
  return { today: calc.day(today), week: calc.week(mondayOf(today)), totalBalanceMs: calc.totalBalanceMs(today) }
}

/** Saldo mit Vorzeichen: "+1:15", "−0:30", "0:00" */
export function formatSigned(ms: number): string {
  const min = Math.trunc(Math.abs(ms) / MIN)
  const text = `${Math.floor(min / 60)}:${String(min % 60).padStart(2, '0')}`
  if (min === 0) return text
  return (ms > 0 ? '+' : '−') + text
}

// ---------- Kalender für Wochen- und Monatsansicht ----------

/** Kalenderwoche nach ISO 8601 (die Woche mit dem ersten Donnerstag des Jahres ist KW 1) */
export function isoWeek(day: string): number {
  const thursday = parseDay(addDays(mondayOf(day), 3))
  const jan1 = new Date(thursday.getFullYear(), 0, 1, 12)
  const dayOfYear = Math.round((thursday.getTime() - jan1.getTime()) / 86400000)
  return Math.floor(dayOfYear / 7) + 1
}

/** Monat eines Tages als "JJJJ-MM" */
export function monthOf(day: string): string {
  return day.slice(0, 7)
}

export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(y, m - 1 + n, 1, 12)
  return dayKey(d).slice(0, 7)
}

/** Alle Wochen eines Monats. Eine Woche gehört zu dem Monat, in dem ihr Montag liegt. */
export function mondaysInMonth(month: string): string[] {
  const result: string[] = []
  let m = mondayOf(`${month}-01`)
  if (monthOf(m) !== month) m = addDays(m, 7)
  for (; monthOf(m) === month; m = addDays(m, 7)) result.push(m)
  return result
}

export type WeekState = 'before' | 'done' | 'running' | 'future'

/**
 * Stand einer Woche: vor dem Startdatum, abgeschlossen, laufend oder zukünftig.
 * Nur abgeschlossene Wochen zählen zum Gesamtsaldo.
 */
export function weekState(monday: string, today: string, startDay: string): WeekState {
  if (monday > today) return 'future'
  if (addDays(monday, 6) >= today) return 'running'
  if (monday < mondayOf(startDay)) return 'before'
  return 'done'
}

/** Farbe eines Tages (Regel 11): über Richtwert grün, darunter rot, genau weiß, sonst neutral */
export function dayTone(d: DaySummary, dailyMs: number): 'pos' | 'neg' | 'even' | 'neutral' {
  if (d.absence || d.creditedMs <= 0) return 'neutral'
  if (d.creditedMs > dailyMs) return 'pos'
  if (d.creditedMs < dailyMs) return 'neg'
  return 'even'
}

/** Farbe einer Woche (Regel 12): Plus grün, Minus rot, genau Soll weiß, nicht abgeschlossen neutral */
export function weekTone(w: WeekSummary, state: WeekState): 'pos' | 'neg' | 'even' | 'neutral' {
  if (state !== 'done') return 'neutral'
  if (w.balanceMs > 0) return 'pos'
  if (w.balanceMs < 0) return 'neg'
  return 'even'
}

/**
 * Alle Tage eines Zeitraums (beide Enden eingeschlossen).
 * Auf Wunsch ohne Samstage und Sonntage. Leer, wenn das Ende vor dem Anfang liegt.
 */
export function rangeDays(from: string, to: string, skipWeekend: boolean): string[] {
  const result: string[] = []
  for (let d = from, i = 0; d <= to && i < 3660; d = addDays(d, 1), i++) {
    const weekday = parseDay(d).getDay()
    if (skipWeekend && (weekday === 0 || weekday === 6)) continue
    result.push(d)
  }
  return result
}
