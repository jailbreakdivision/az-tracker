import { describe, expect, it } from 'vitest'
import { holidayName, holidaysOf } from './holidays'

describe('Feiertage in NRW', () => {
  it('alle elf Feiertage 2027', () => {
    expect([...holidaysOf(2027).keys()].sort()).toEqual([
      '2027-01-01', '2027-03-26', '2027-03-29', '2027-05-01', '2027-05-06', '2027-05-17',
      '2027-05-27', '2027-10-03', '2027-11-01', '2027-12-25', '2027-12-26',
    ])
  })
  it.each([
    ['2024-04-01', 'Ostermontag'],
    ['2025-04-21', 'Ostermontag'],
    ['2026-04-06', 'Ostermontag'],
    ['2026-05-14', 'Christi Himmelfahrt'],
    ['2026-05-25', 'Pfingstmontag'],
    ['2026-06-04', 'Fronleichnam'],
    ['2028-04-17', 'Ostermontag'],
    ['2038-04-26', 'Ostermontag'], // spätestmögliches Osterfest
  ])('%s ist %s', (day, name) => {
    expect(holidayName(day)).toBe(name)
  })
  it('keine Feiertage in NRW', () => {
    for (const d of ['2026-12-24', '2026-12-31', '2026-10-31', '2026-01-06', '2026-08-15']) {
      expect(holidayName(d)).toBeNull()
    }
  })
})
