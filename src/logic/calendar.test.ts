import { describe, expect, it } from 'vitest'
import {
  addMonths,
  createCalculator,
  dayTone,
  isoWeek,
  MIN,
  mondaysInMonth,
  yearSummary,
  weekState,
  weekTone,
  type DayInfo,
  type Settings,
} from './rules'
import { dayKey, type Block } from './time'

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
    { day: '2026-12-17', absence: 'feiertag' },
    { day: '2026-12-18', absence: 'urlaub' },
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

describe('Jahresübersicht', () => {
  const weekOf = (monday: number, month: number, hours: number) =>
    [0, 1, 2, 3].map((i) => {
      const d = new Date(2027, month - 1, monday + i, 8)
      return { day: dayKey(d), start: d.getTime(), end: d.getTime() + hours * H }
    })
  // Erste zwei Januarwochen 2027 je 4 × 9 h (+4), zweite Februarwoche 4 × 7 h (−4), übrige leer
  const blocks = [...weekOf(4, 1, 9), ...weekOf(11, 1, 9), ...weekOf(1, 2, 7)]
  const s: Settings = { ...settings, startDay: '2027-01-04' }
  const run = (today: string) => {
    const calc = createCalculator(blocks, [], s, new Date(`${today}T12:00:00`).getTime())
    return { calc, year: yearSummary(calc, 2027, today, s.startDay) }
  }

  it('zählt nur abgeschlossene Wochen', () => {
    const { year } = run('2027-01-18')
    expect(year).toHaveLength(12)
    expect(year[0]).toMatchObject({ month: '2027-01', doneWeeks: 2, totalMs: 72 * H, targetMs: 64 * H, balanceMs: 8 * H })
    expect(year[1].doneWeeks).toBe(0)
    expect(year[1].balanceMs).toBe(0)
  })
  it('Monate zusammen ergeben den Gesamtsaldo', () => {
    const { calc, year } = run('2027-03-10')
    expect(year[0].balanceMs).toBe(8 * H - 64 * H) // zwei leere Wochen im Januar
    expect(year[1].balanceMs).toBe(-4 * H - 96 * H)
    expect(year.reduce((n, m) => n + m.balanceMs, 0)).toBe(calc.totalBalanceMs('2027-03-10'))
  })
})
