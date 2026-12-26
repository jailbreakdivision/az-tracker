// Gesetzliche Feiertage in Nordrhein-Westfalen (gilt auch für Wuppertal).
// Die beweglichen Feiertage werden aus dem Osterdatum berechnet, es ist keine Internetverbindung nötig.

import { dayKey } from './time'

/** Ostersonntag nach der gregorianischen Osterformel */
function easter(year: number): Date {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const g = Math.floor((8 * b + 13) / 25)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  const day = ((h + l - 7 * m + 114) % 31) + 1
  return new Date(year, month - 1, day, 12)
}

const cache = new Map<number, Map<string, string>>()

/** Alle Feiertage eines Jahres: Kalendertag → Name */
export function holidaysOf(year: number): Map<string, string> {
  const cached = cache.get(year)
  if (cached) return cached
  const e = easter(year)
  const fixed = (month: number, day: number) => dayKey(new Date(year, month - 1, day, 12))
  const moving = (offset: number) => dayKey(new Date(year, e.getMonth(), e.getDate() + offset, 12))
  const result = new Map([
    [fixed(1, 1), 'Neujahr'],
    [moving(-2), 'Karfreitag'],
    [moving(1), 'Ostermontag'],
    [fixed(5, 1), 'Tag der Arbeit'],
    [moving(39), 'Christi Himmelfahrt'],
    [moving(50), 'Pfingstmontag'],
    [moving(60), 'Fronleichnam'],
    [fixed(10, 3), 'Tag der Deutschen Einheit'],
    [fixed(11, 1), 'Allerheiligen'],
    [fixed(12, 25), '1. Weihnachtstag'],
    [fixed(12, 26), '2. Weihnachtstag'],
  ])
  cache.set(year, result)
  return result
}

/** Name des Feiertags, oder null */
export function holidayName(day: string): string | null {
  return holidaysOf(Number(day.slice(0, 4))).get(day) ?? null
}
