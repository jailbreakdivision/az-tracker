import { describe, expect, it } from 'vitest'
import { countWorkdays, groupAbsences, rangeDays, type DayInfo } from './rules'

const info = (day: string, absence: DayInfo['absence']): DayInfo => ({ day, pauseMin: 0, absence })

describe('Zeitraum für Abwesenheiten', () => {
  it('ein einzelner Tag', () => {
    expect(rangeDays('2026-12-23', '2026-12-23')).toEqual(['2026-12-23'])
  })
  it('geht über den Jahreswechsel', () => {
    expect(rangeDays('2026-12-30', '2027-01-02')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'])
  })
  it('Ende vor Anfang ergibt nichts', () => {
    expect(rangeDays('2026-12-24', '2026-12-23')).toEqual([])
  })
  it('zählt nur Montag bis Donnerstag ohne Feiertage', () => {
    expect(countWorkdays(rangeDays('2026-12-21', '2027-01-03'))).toBe(8)
    expect(countWorkdays(rangeDays('2027-05-03', '2027-05-09'))).toBe(3) // Christi Himmelfahrt
    expect(countWorkdays(['2026-12-18'])).toBe(0)
  })
})

describe('Zusammenfassen zu Zeiträumen', () => {
  it('überbrückt Wochenenden, trennt Arten und Lücken', () => {
    const groups = groupAbsences([
      info('2026-12-14', 'urlaub'),
      info('2026-12-10', 'urlaub'),
      info('2026-12-11', 'urlaub'),
      info('2026-12-15', 'krank'),
      info('2026-12-17', 'krank'),
      info('2026-12-18', null),
    ])
    expect(groups).toEqual([
      { type: 'krank', days: ['2026-12-17'] },
      { type: 'krank', days: ['2026-12-15'] },
      { type: 'urlaub', days: ['2026-12-10', '2026-12-11', '2026-12-14'] },
    ])
  })
})
