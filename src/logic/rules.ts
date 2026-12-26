// Fachliche Regeln: Viertelstunden-Rundung, Wochen-Soll, Wochensaldo, Gesamtsaldo.
// Reine Rechenfunktionen, vollständig durch Tests abgesichert.

import { holidayName } from './holidays'
import { blockMs, dayKey, type Block } from './time'

export const MIN = 60000
const QUARTER = 15 * MIN

export interface DayInfo {
  day: string
  absence: 'urlaub' | 'krank' | 'feiertag' | null
}

export interface Settings {
  /** Wochen-Soll in Minuten (Standard 32 Stunden) */
  weeklyMin: number
  /** Tagesrichtwert in Minuten (Standard 8 Stunden) */
  dailyMin: number
  /** Erster Tag, ab dem der Gesamtsaldo zählt ("JJJJ-MM-TT") */
  startDay: string
  /** Anfangssaldo in Minuten (kann negativ sein) */
  initialMin: number
}

export const DEFAULTS: Omit<Settings, 'startDay'> = {
  weeklyMin: 32 * 60,
  dailyMin: 8 * 60,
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

/** Reguläre Arbeitstage sind Montag bis Donnerstag */
export function isWorkday(day: string): boolean {
  const weekday = parseDay(day).getDay()
  return weekday >= 1 && weekday <= 4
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

export interface DaySummary {
  day: string
  /** Erfasste Zeit aller Blöcke */
  blocksMs: number
  /** Gearbeitete Zeit nach der Viertelstunden-Regel */
  workedMs: number
  /** Gutschrift für Feiertag, Urlaub oder Krankheit */
  creditMs: number
  /** Was der Tag zur Wochensumme beiträgt: gearbeitet plus Gutschrift */
  totalMs: number
  absence: DayInfo['absence']
  /** Name des gesetzlichen Feiertags, oder null */
  holiday: string | null
}

export interface WeekSummary {
  monday: string
  days: DaySummary[]
  totalMs: number
  creditMs: number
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
  const weeklyMs = s.weeklyMin * MIN
  const blocksByDay = new Map<string, number>()
  for (const b of blocks) blocksByDay.set(b.day, (blocksByDay.get(b.day) ?? 0) + blockMs(b, now))
  const infoByDay = new Map(days.map((d) => [d.day, d]))

  /**
   * Das Wochen-Soll bleibt immer gleich. Feiertage, Urlaub und Krankheit zählen von
   * Montag bis Donnerstag wie ein gearbeiteter Tag, zusammen höchstens bis zum Wochen-Soll.
   */
  function week(monday: string): WeekSummary {
    let creditLeft = weeklyMs
    const ds = weekDays(monday).map((key): DaySummary => {
      const info = infoByDay.get(key)
      const holiday = holidayName(key)
      const absence = info?.absence ?? null
      const blocksMs = blocksByDay.get(key) ?? 0
      const workedMs = creditedMs(blocksMs, dailyMs)
      const creditMs = (holiday || absence) && isWorkday(key) ? Math.min(dailyMs, creditLeft) : 0
      creditLeft -= creditMs
      return { day: key, blocksMs, workedMs, creditMs, totalMs: workedMs + creditMs, absence, holiday }
    })
    const sum = (f: (d: DaySummary) => number) => ds.reduce((n, d) => n + f(d), 0)
    const totalMs = sum((d) => d.totalMs)
    return {
      monday,
      days: ds,
      totalMs,
      creditMs: sum((d) => d.creditMs),
      targetMs: weeklyMs,
      balanceMs: totalMs - weeklyMs,
    }
  }

  function day(key: string): DaySummary {
    return week(mondayOf(key)).days.find((d) => d.day === key)!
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
  if (d.absence || d.holiday || d.workedMs <= 0) return 'neutral'
  if (d.workedMs > dailyMs) return 'pos'
  if (d.workedMs < dailyMs) return 'neg'
  return 'even'
}

/** Farbe einer Woche (Regel 12): Plus grün, Minus rot, genau Soll weiß, nicht abgeschlossen neutral */
export function weekTone(w: WeekSummary, state: WeekState): 'pos' | 'neg' | 'even' | 'neutral' {
  if (state !== 'done') return 'neutral'
  if (w.balanceMs > 0) return 'pos'
  if (w.balanceMs < 0) return 'neg'
  return 'even'
}

export interface MonthWeek extends WeekSummary {
  state: WeekState
}

export interface MonthSummary {
  month: string
  weeks: MonthWeek[]
  /** Anzahl abgeschlossener Wochen. Nur sie gehen in Summe, Soll und Saldo ein. */
  doneWeeks: number
  totalMs: number
  targetMs: number
  balanceMs: number
}

type Calculator = ReturnType<typeof createCalculator>

/** Ein Monat besteht aus den Wochen, deren Montag in ihm liegt */
export function monthSummary(calc: Calculator, month: string, today: string, startDay: string): MonthSummary {
  const weeks = mondaysInMonth(month).map((m) => ({ ...calc.week(m), state: weekState(m, today, startDay) }))
  const done = weeks.filter((w) => w.state === 'done')
  const totalMs = done.reduce((n, w) => n + w.totalMs, 0)
  const targetMs = done.reduce((n, w) => n + w.targetMs, 0)
  return { month, weeks, doneWeeks: done.length, totalMs, targetMs, balanceMs: totalMs - targetMs }
}

/** Die zwölf Monate eines Jahres */
export function yearSummary(calc: Calculator, year: number, today: string, startDay: string): MonthSummary[] {
  return Array.from({ length: 12 }, (_, i) =>
    monthSummary(calc, `${year}-${String(i + 1).padStart(2, '0')}`, today, startDay),
  )
}

// ---------- Abwesenheiten ----------

const ABSENCE_LABEL = { urlaub: 'Urlaub', krank: 'Krank', feiertag: 'Feiertag' } as const

/** Bezeichnung für einen freien Tag. Ein gesetzlicher Feiertag geht vor. */
export function absenceLabel(d: Pick<DaySummary, 'absence' | 'holiday'>): string | null {
  if (d.holiday) return 'Feiertag'
  return d.absence ? ABSENCE_LABEL[d.absence] : null
}

/** Alle Tage eines Zeitraums, beide Enden eingeschlossen. Leer, wenn das Ende vor dem Anfang liegt. */
export function rangeDays(from: string, to: string): string[] {
  const result: string[] = []
  for (let d = from, i = 0; d <= to && i < 3660; d = addDays(d, 1), i++) result.push(d)
  return result
}

/** Wie viele Tage eines Zeitraums wirklich angerechnet werden: Mo–Do ohne Feiertage */
export function countWorkdays(days: string[]): number {
  return days.filter((d) => isWorkday(d) && !holidayName(d)).length
}

export interface AbsenceRange {
  type: NonNullable<DayInfo['absence']>
  days: string[]
}

/** Fasst eingetragene Tage zu Zeiträumen zusammen (Wochenenden dazwischen trennen nicht), neueste zuerst */
export function groupAbsences(days: DayInfo[]): AbsenceRange[] {
  const result: AbsenceRange[] = []
  for (const d of [...days].sort((a, b) => a.day.localeCompare(b.day))) {
    if (!d.absence) continue
    const last = result[result.length - 1]
    let next = last && addDays(last.days[last.days.length - 1], 1)
    while (next && next < d.day && [0, 6].includes(parseDay(next).getDay())) next = addDays(next, 1)
    if (last && last.type === d.absence && next === d.day) last.days.push(d.day)
    else result.push({ type: d.absence, days: [d.day] })
  }
  return result.reverse()
}
