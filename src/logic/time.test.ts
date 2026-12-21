import { describe, expect, it } from 'vitest'
import { blockMs, dayKey, formatClock, formatHM, formatHMS, sumMs, type Block } from './time'

const H = 3600000
const M = 60000
const at = (h: number, m = 0, s = 0) => new Date(2026, 11, 21, h, m, s).getTime()
const block = (start: number, end: number | null): Block => ({ day: dayKey(start), start, end })

describe('dayKey', () => {
  it('liefert den Kalendertag in Ortszeit', () => {
    expect(dayKey(at(0, 0))).toBe('2026-12-21')
    expect(dayKey(at(23, 59, 59))).toBe('2026-12-21')
    expect(dayKey(new Date(2027, 0, 5, 9))).toBe('2027-01-05')
  })
})

describe('blockMs und sumMs', () => {
  it('rechnet einen abgeschlossenen Block', () => {
    expect(blockMs(block(at(8), at(12, 30)), at(20))).toBe(4 * H + 30 * M)
  })
  it('rechnet einen laufenden Block bis jetzt', () => {
    expect(blockMs(block(at(8), null), at(9, 15))).toBe(H + 15 * M)
  })
  it('wird nie negativ', () => {
    expect(blockMs(block(at(9), at(8)), at(10))).toBe(0)
  })
  it('addiert mehrere Blöcke eines Tages', () => {
    const blocks = [block(at(8), at(12)), block(at(13), at(15, 30)), block(at(16), null)]
    expect(sumMs(blocks, at(16, 45))).toBe(4 * H + 2 * H + 30 * M + 45 * M)
  })
  it('ergibt 0 ohne Blöcke', () => {
    expect(sumMs([], at(12))).toBe(0)
  })
})

describe('Formatierung', () => {
  it('formatHM', () => {
    expect(formatHM(0)).toBe('0:00')
    expect(formatHM(8 * H + 5 * M + 59000)).toBe('8:05')
    expect(formatHM(32 * H)).toBe('32:00')
  })
  it('formatHMS', () => {
    expect(formatHMS(0)).toBe('00:00:00')
    expect(formatHMS(8 * H + 5 * M + 9000)).toBe('08:05:09')
  })
  it('formatClock', () => {
    expect(formatClock(at(8, 5))).toBe('08:05')
  })
})
