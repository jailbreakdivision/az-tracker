import { describe, expect, it } from 'vitest'
import {
  addMonths,
  createCalculator,
  dayTone,
  isoWeek,
  MIN,
  mondaysInMonth,
  weekState,
  weekTone,
  type DayInfo,
  type Settings,
} from './rules'
import type { Block } from './time'

const H = 60 * MIN
const settings: Settings = { weeklyMin: 32 * 60, dailyMin: 8 * 60, startDay: '2026-12-07', initialMin: 0 }

function work(day: string, durationMs: number): Block {
  const [y, m, d] = day.split('-').map(Number)
  const start = new Date(y, m - 1, d, 8).getTime()
  return { day, start, end: start + durationMs }
}

describe('Kalenderwoche', () => {
  it.each([
    ['2026-12-21', 52],
    ['2026-12-27', 52],
    ['2026-12-28', 53],
    ['2027-01-03', 53],
    ['2027-01-04', 1],
    ['2026-01-01', 1],
    ['2025-12-29', 1],
    ['2024-12-30', 1],
    ['2023-01-01', 52],
    ['2026-06-15', 25],
  ])('%s liegt in KW %i', (day, week) => {
    expect(isoWeek(day)).toBe(week)
  })
})

describe('Monate', () => {
  it('addMonths', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01')
    expect(addMonths('2027-01', -1)).toBe('2026-12')
    expect(addMonths('2026-05', -5)).toBe('2025-12')
  })
  it('Wochen gehören zum Monat ihres Montags', () => {
    expect(mondaysInMonth('2026-12')).toEqual(['2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28'])
    // Der 30.11. ist ein Montag: die Woche 30.11.–6.12. gehört zum November
    expect(mondaysInMonth('2026-11')).toEqual(['2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30'])
    expect(mondaysInMonth('2027-02')).toEqual(['2027-02-01', '2027-02-08', '2027-02-15', '2027-02-22'])
  })
})

describe('Stand einer Woche', () => {
  const today = '2026-12-23'
  it('unterscheidet vor Start, abgeschlossen, laufend, zukünftig', () => {
    expect(weekState('2026-11-30', today, '2026-12-07')).toBe('before')
    expect(weekState('2026-12-07', today, '2026-12-07')).toBe('done')
    expect(weekState('2026-12-14', today, '2026-12-07')).toBe('done')
    expect(weekState('2026-12-21', today, '2026-12-07')).toBe('running')
    expect(weekState('2026-12-28', today, '2026-12-07')).toBe('future')
  })
  it('am Sonntag läuft die Woche noch, am Montag ist sie abgeschlossen', () => {
    expect(weekState('2026-12-21', '2026-12-27', '2026-12-07')).toBe('running')
    expect(weekState('2026-12-21', '2026-12-28', '2026-12-07')).toBe('done')
  })
  it('Startdatum mitten in der Woche: die Woche zählt ganz', () => {
    expect(weekState('2026-12-07', today, '2026-12-10')).toBe('done')
  })
})

describe('Farben', () => {
  const blocks = [
    work('2026-12-14', 9 * H),
    work('2026-12-15', 8 * H + 10 * MIN),
    work('2026-12-16', 5 * H),
    work('2026-12-17', 9 * H),
  ]
  const days: DayInfo[] = [
    { day: '2026-12-17', pauseMin: 0, absence: 'feiertag' },
    { day: '2026-12-18', pauseMin: 0, absence: 'urlaub' },
  ]
  const calc = createCalculator(blocks, days, settings, Date.now())
  const daily = 8 * H

  it('Tage (Regel 11)', () => {
    expect(dayTone(calc.day('2026-12-14'), daily)).toBe('pos')
    expect(dayTone(calc.day('2026-12-15'), daily)).toBe('even') // 8:10 → 8:00
    expect(dayTone(calc.day('2026-12-16'), daily)).toBe('neg')
    expect(dayTone(calc.day('2026-12-17'), daily)).toBe('neutral') // Abwesenheit, trotz Arbeitszeit
    expect(dayTone(calc.day('2026-12-18'), daily)).toBe('neutral')
    expect(dayTone(calc.day('2026-12-19'), daily)).toBe('neutral') // keine Arbeitszeit
  })

  it('Wochen (Regel 12)', () => {
    // 9 + 8 + 5 + 9 = 31, plus 8 Gutschrift am Donnerstag, minus 32 → +7
    const w = calc.week('2026-12-14')
    expect(w.balanceMs).toBe(7 * H)
    expect(weekTone(w, 'done')).toBe('pos')
    expect(weekTone(w, 'running')).toBe('neutral')
    expect(weekTone(w, 'future')).toBe('neutral')
    expect(weekTone(w, 'before')).toBe('neutral')
    expect(weekTone(calc.week('2026-12-07'), 'done')).toBe('neg')
    const even = createCalculator(
      ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10'].map((d) => work(d, 8 * H)),
      [],
      settings,
      Date.now(),
    )
    expect(weekTone(even.week('2026-12-07'), 'done')).toBe('even')
  })
})
