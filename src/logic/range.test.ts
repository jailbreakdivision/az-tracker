import { describe, expect, it } from 'vitest'
import { computeOverview, rangeDays, type DayInfo, type Settings } from './rules'

describe('Zeitraum für Abwesenheiten', () => {
  it('ein einzelner Tag', () => {
    expect(rangeDays('2026-12-23', '2026-12-23', true)).toEqual(['2026-12-23'])
  })
  it('lässt Wochenenden auf Wunsch aus', () => {
    // Donnerstag 24.12. bis Dienstag 29.12.
    expect(rangeDays('2026-12-24', '2026-12-29', true)).toEqual(['2026-12-24', '2026-12-25', '2026-12-28', '2026-12-29'])
    expect(rangeDays('2026-12-24', '2026-12-29', false)).toHaveLength(6)
  })
  it('geht über den Jahreswechsel', () => {
    expect(rangeDays('2026-12-30', '2027-01-04', true)).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-04'])
  })
  it('nur Wochenende ergibt ohne Wochenenden nichts', () => {
    expect(rangeDays('2026-12-26', '2026-12-27', true)).toEqual([])
  })
  it('Ende vor Anfang ergibt nichts', () => {
    expect(rangeDays('2026-12-24', '2026-12-23', false)).toEqual([])
  })
  it('zwei Wochen Urlaub (Mo–Fr) setzen das Soll beider Wochen auf 0', () => {
    const settings: Settings = { weeklyMin: 1920, dailyMin: 480, pauseMin: 30, startDay: '2026-12-07', initialMin: 0 }
    const days: DayInfo[] = rangeDays('2026-12-07', '2026-12-18', true).map((day) => ({ day, pause: false, absence: 'urlaub' }))
    expect(days).toHaveLength(10)
    const o = computeOverview([], days, settings, new Date(2026, 11, 22, 12).getTime())
    expect(o.totalBalanceMs).toBe(0)
  })
})
