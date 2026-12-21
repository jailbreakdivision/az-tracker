import { describe, expect, it } from 'vitest'
import {
  addDays,
  computeOverview,
  creditedMs,
  dayActualMs,
  formatSigned,
  mondayOf,
  weekDays,
  weekTargetMs,
  MIN,
  type DayInfo,
  type Settings,
} from './rules'
import { dayKey, type Block } from './time'

const H = 60 * MIN
const hm = (h: number, m = 0) => h * H + m * MIN
const DAILY = hm(8)

const settings: Settings = { weeklyMin: 32 * 60, dailyMin: 8 * 60, pauseMin: 30, startDay: '2026-12-07', initialMin: 0 }

/** Ein Block am angegebenen Tag ab 8:00 Uhr mit der angegebenen Dauer */
function work(day: string, durationMs: number, startHour = 8): Block {
  const [y, m, d] = day.split('-').map(Number)
  const start = new Date(y, m - 1, d, startHour).getTime()
  return { day, start, end: start + durationMs }
}
const noon = (day: string) => {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(y, m - 1, d, 12).getTime()
}

describe('Viertelstunden-Regel (Regel 5)', () => {
  it.each([
    [hm(8, 14), hm(8, 0)],
    [hm(8, 15), hm(8, 15)],
    [hm(8, 29), hm(8, 15)],
    [hm(9, 0), hm(9, 0)],
    [hm(7, 46), hm(8, 0)],
    [hm(7, 45), hm(7, 45)],
    [hm(5, 0), hm(5, 0)],
  ])('Beispiele aus der Vorgabe: %i → %i', (actual, expected) => {
    expect(creditedMs(actual, DAILY)).toBe(expected)
  })

  it('weitere Fälle', () => {
    expect(creditedMs(hm(8, 0), DAILY)).toBe(hm(8, 0))
    expect(creditedMs(hm(8, 30), DAILY)).toBe(hm(8, 30))
    expect(creditedMs(hm(8, 44), DAILY)).toBe(hm(8, 30))
    expect(creditedMs(hm(7, 31), DAILY)).toBe(hm(7, 45))
    expect(creditedMs(hm(7, 30), DAILY)).toBe(hm(7, 30))
    expect(creditedMs(hm(12, 59), DAILY)).toBe(hm(12, 45))
  })

  it('Sekunden zählen nicht als volle Minute', () => {
    expect(creditedMs(hm(8, 14) + 59000, DAILY)).toBe(hm(8, 0))
    expect(creditedMs(hm(7, 45) + 1000, DAILY)).toBe(hm(8, 0))
  })

  it('sehr kurze Tage werden zur nächsten Viertelstunde aufgerundet', () => {
    expect(creditedMs(hm(0, 10), DAILY)).toBe(hm(0, 15))
    expect(creditedMs(hm(0, 1), DAILY)).toBe(hm(0, 15))
  })

  it('Tag ohne Arbeitszeit bleibt 0', () => {
    expect(creditedMs(0, DAILY)).toBe(0)
  })
})

describe('Pause (Regel 4)', () => {
  it('zieht die Pause nur ab, wenn sie aktiviert ist', () => {
    expect(dayActualMs(hm(8, 45), false, 30 * MIN)).toBe(hm(8, 45))
    expect(dayActualMs(hm(8, 45), true, 30 * MIN)).toBe(hm(8, 15))
  })
  it('wird nie negativ', () => {
    expect(dayActualMs(hm(0, 20), true, 30 * MIN)).toBe(0)
  })
  it('Pause wird vor der Rundung abgezogen', () => {
    // 8:40 gearbeitet, 30 Min Pause → 8:10 → gewertet 8:00
    expect(creditedMs(dayActualMs(hm(8, 40), true, 30 * MIN), DAILY)).toBe(hm(8, 0))
  })
})

describe('Wochen-Soll (Regel 7)', () => {
  it('sinkt je Abwesenheitstag um 8 Stunden, höchstens bis 0', () => {
    expect(weekTargetMs(hm(32), 0, DAILY)).toBe(hm(32))
    expect(weekTargetMs(hm(32), 1, DAILY)).toBe(hm(24))
    expect(weekTargetMs(hm(32), 4, DAILY)).toBe(0)
    expect(weekTargetMs(hm(32), 5, DAILY)).toBe(0)
  })
})

describe('Kalender', () => {
  it('mondayOf', () => {
    expect(mondayOf('2026-12-21')).toBe('2026-12-21') // Montag
    expect(mondayOf('2026-12-23')).toBe('2026-12-21') // Mittwoch
    expect(mondayOf('2026-12-27')).toBe('2026-12-21') // Sonntag
    expect(mondayOf('2027-01-01')).toBe('2026-12-28') // über den Jahreswechsel
  })
  it('addDays über Monats-, Jahres- und Zeitumstellungsgrenzen', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30') // Sommerzeit-Umstellung
    expect(addDays('2026-10-24', 2)).toBe('2026-10-26') // Winterzeit-Umstellung
  })
  it('weekDays', () => {
    expect(weekDays('2026-12-21')).toEqual([
      '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27',
    ])
  })
})

describe('Wochensaldo und Gesamtsaldo (Regeln 6 und 8)', () => {
  // Woche 1 (7.–13.12.): 4 × 8:14 → gewertet 4 × 8:00 = 32:00 → Saldo 0
  const week1 = ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10'].map((d) => work(d, hm(8, 14)))
  // Woche 2 (14.–20.12.): 9:00 + 8:20 + 8:00 + 5:00 → 9:00 + 8:15 + 8:00 + 5:00 = 30:15 → Saldo −1:45
  const week2 = [
    work('2026-12-14', hm(9, 0)),
    work('2026-12-15', hm(8, 20)),
    work('2026-12-17', hm(8, 0)),
    work('2026-12-19', hm(5, 0)),
  ]
  // Woche 3 (21.–27.12., laufend): Montag 8:30, Dienstag bisher 2 Blöcke
  const week3 = [
    work('2026-12-21', hm(8, 30)),
    work('2026-12-22', hm(2, 0), 8),
    work('2026-12-22', hm(1, 0), 11),
  ]
  const blocks = [...week1, ...week2, ...week3]
  const now = new Date(2026, 11, 22, 18).getTime()

  it('laufende Woche: Fortschritt, zählt nicht zum Gesamtsaldo', () => {
    const o = computeOverview(blocks, [], settings, now)
    expect(o.today.blocksMs).toBe(hm(3, 0))
    expect(o.today.creditedMs).toBe(hm(3, 0))
    expect(o.week.monday).toBe('2026-12-21')
    expect(o.week.creditedMs).toBe(hm(11, 30))
    expect(o.week.targetMs).toBe(hm(32))
    expect(o.totalBalanceMs).toBe(-hm(1, 45))
  })

  it('am Sonntag zählt die laufende Woche noch nicht, am Montag danach schon', () => {
    const sunday = computeOverview(blocks, [], settings, noon('2026-12-27'))
    expect(sunday.totalBalanceMs).toBe(-hm(1, 45))
    const monday = computeOverview(blocks, [], settings, noon('2026-12-28'))
    // Woche 3: 8:30 + 3:00 = 11:30 → −20:30
    expect(monday.totalBalanceMs).toBe(-hm(1, 45) - hm(20, 30))
  })

  it('Anfangssaldo wird addiert', () => {
    const o = computeOverview(blocks, [], { ...settings, initialMin: 5 * 60 }, now)
    expect(o.totalBalanceMs).toBe(hm(5) - hm(1, 45))
  })

  it('Wochen vor dem Startdatum zählen nicht', () => {
    const o = computeOverview(blocks, [], { ...settings, startDay: '2026-12-14' }, now)
    expect(o.totalBalanceMs).toBe(-hm(1, 45))
    const later = computeOverview(blocks, [], { ...settings, startDay: '2026-12-21' }, now)
    expect(later.totalBalanceMs).toBe(0)
  })

  it('liegt das Startdatum mitten in der Woche, zählt die ganze Woche', () => {
    const o = computeOverview(blocks, [], { ...settings, startDay: '2026-12-16' }, now)
    expect(o.totalBalanceMs).toBe(-hm(1, 45))
  })

  it('eine Woche ohne Einträge ergibt das volle Minus', () => {
    const o = computeOverview(week1, [], settings, now)
    expect(o.totalBalanceMs).toBe(-hm(32))
  })

  it('Abwesenheitstage senken das Soll der Woche', () => {
    const days: DayInfo[] = [
      { day: '2026-12-16', pause: false, absence: 'urlaub' },
      { day: '2026-12-18', pause: false, absence: 'krank' },
    ]
    // Woche 2: 30:15 gewertet, Soll 32 − 16 = 16 → +14:15
    const o = computeOverview(blocks, days, settings, now)
    expect(o.totalBalanceMs).toBe(hm(14, 15))
  })

  it('Pause wird pro Tag abgezogen', () => {
    const days: DayInfo[] = [{ day: '2026-12-14', pause: true, absence: null }]
    // Montag Woche 2: 9:00 − 0:30 = 8:30 statt 9:00 → Saldo −2:15
    const o = computeOverview(blocks, days, settings, now)
    expect(o.totalBalanceMs).toBe(-hm(2, 15))
  })

  it('laufender Timer zählt live mit', () => {
    const start = new Date(2026, 11, 22, 14).getTime()
    const running: Block = { day: dayKey(start), start, end: null }
    const o = computeOverview([...blocks, running], [], settings, now)
    expect(o.today.blocksMs).toBe(hm(7, 0))
  })
})

describe('formatSigned', () => {
  it('zeigt Vorzeichen', () => {
    expect(formatSigned(hm(1, 15))).toBe('+1:15')
    expect(formatSigned(-hm(0, 30))).toBe('−0:30')
    expect(formatSigned(0)).toBe('0:00')
    expect(formatSigned(-hm(20, 30))).toBe('−20:30')
  })
})
