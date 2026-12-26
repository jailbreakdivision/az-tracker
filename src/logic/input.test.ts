import { describe, expect, it } from 'vitest'
import { parseDuration } from './input'

describe('parseDuration', () => {
  it.each([
    ['32', 1920],
    ['32:00', 1920],
    ['32:30', 1950],
    ['32,5', 1950],
    ['32.25', 1935],
    [' 8:05 ', 485],
    ['0', 0],
  ])('"%s" → %i Minuten', (text, minutes) => {
    expect(parseDuration(text)).toBe(minutes)
  })

  it('negative Werte nur wenn erlaubt', () => {
    expect(parseDuration('-1:15')).toBeNull()
    expect(parseDuration('-1:15', true)).toBe(-75)
    expect(parseDuration('−2', true)).toBe(-120)
    expect(parseDuration('+3:30', true)).toBe(210)
    expect(parseDuration('-0', true)).toBe(0)
  })

  it.each(['', 'abc', '8:60', '8:5:3', '1e3', '--2', '8:'])('ungültig: "%s"', (text) => {
    expect(parseDuration(text, true)).toBeNull()
  })
})
