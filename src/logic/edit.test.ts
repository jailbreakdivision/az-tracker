import { describe, expect, it } from 'vitest'
import { endsNextDay, fromLocalInput, hasOverlap, needsStopPrompt, resolveEnd, timeOnDay, toLocalInput } from './edit'
import type { Block } from './time'

const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).getTime()
const b = (start: number, end: number | null): Block => ({ day: '2026-12-21', start, end })

describe('timeOnDay und resolveEnd', () => {
  it('setzt Uhrzeit auf den Tag', () => {
    expect(timeOnDay('2026-12-21', '08:05')).toBe(at(21, 8, 5))
  })
  it('Ende nach dem Start bleibt am selben Tag', () => {
    expect(resolveEnd('2026-12-21', at(21, 8), '16:30')).toBe(at(21, 16, 30))
  })
  it('Ende vor dem Start bedeutet Folgetag', () => {
    expect(resolveEnd('2026-12-21', at(21, 22), '00:30')).toBe(at(22, 0, 30))
  })
  it('Ende gleich Start ergibt Dauer 0', () => {
    expect(resolveEnd('2026-12-21', at(21, 8), '08:00')).toBe(at(21, 8))
  })
  it('endsNextDay', () => {
    expect(endsNextDay(b(at(21, 22), at(22, 0, 30)))).toBe(true)
    expect(endsNextDay(b(at(21, 8), at(21, 16)))).toBe(false)
    expect(endsNextDay(b(at(21, 8), null))).toBe(false)
  })
})

describe('hasOverlap', () => {
  it('erkennt Überschneidungen', () => {
    expect(hasOverlap([b(at(21, 8), at(21, 12)), b(at(21, 11), at(21, 13))], at(21, 20))).toBe(true)
  })
  it('aneinandergrenzende Blöcke sind in Ordnung', () => {
    expect(hasOverlap([b(at(21, 12), at(21, 13)), b(at(21, 8), at(21, 12))], at(21, 20))).toBe(false)
  })
  it('laufender Block zählt bis jetzt', () => {
    expect(hasOverlap([b(at(21, 8), null), b(at(21, 9), at(21, 10))], at(21, 20))).toBe(true)
  })
})

describe('Vergessenes Stoppen (Regel 10)', () => {
  it('kein laufender Timer: keine Nachfrage', () => {
    expect(needsStopPrompt(null, at(21, 12))).toBe(false)
    expect(needsStopPrompt(b(at(21, 8), at(21, 9)), at(22, 12))).toBe(false)
  })
  it('normale Laufzeit am selben Tag: keine Nachfrage', () => {
    expect(needsStopPrompt(b(at(21, 8), null), at(21, 19, 59))).toBe(false)
    expect(needsStopPrompt(b(at(21, 8), null), at(21, 20))).toBe(false)
  })
  it('länger als 12 Stunden: Nachfrage', () => {
    expect(needsStopPrompt(b(at(21, 8), null), at(21, 20, 1))).toBe(true)
  })
  it('über Mitternacht: Nachfrage, auch wenn es nur kurz war', () => {
    expect(needsStopPrompt(b(at(21, 23, 50), null), at(22, 0, 5))).toBe(true)
  })
})

describe('Eingabefeld-Umwandlung', () => {
  it('hin und zurück', () => {
    expect(toLocalInput(at(21, 8, 5))).toBe('2026-12-21T08:05')
    expect(fromLocalInput('2026-12-21T08:05')).toBe(at(21, 8, 5))
  })
})
