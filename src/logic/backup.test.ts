import { describe, expect, it } from 'vitest'
import { backupFileName, createBackup, parseBackup, parseDuration } from './backup'
import type { DayInfo } from './rules'
import type { Block } from './time'

const blocks: Block[] = [
  { id: 1, day: '2026-12-21', start: 1000, end: 5000 },
  { id: 2, day: '2026-12-22', start: 9000, end: null },
]
const days: DayInfo[] = [{ day: '2026-12-21', pause: true, absence: 'urlaub' }]
const settings = [
  { key: 'weeklyMin', value: 1920 },
  { key: 'startDay', value: '2026-12-21' },
  { key: 'initialMin', value: -90 },
]

describe('Backup', () => {
  it('Export und Import ergeben dieselben Daten', () => {
    const text = JSON.stringify(createBackup(blocks, days, settings, Date.UTC(2026, 11, 21)))
    const back = parseBackup(text)
    expect(back.blocks).toEqual(blocks)
    expect(back.days).toEqual(days)
    expect(back.settings).toEqual(settings)
    expect(back.exportedAt).toBe('2026-12-21T00:00:00.000Z')
  })

  it('leeres Backup ist gültig', () => {
    const back = parseBackup(JSON.stringify(createBackup([], [], [], 0)))
    expect(back.blocks).toEqual([])
  })

  const valid = () => createBackup(blocks, days, settings, 0) as any

  it.each([
    ['kein JSON', 'hallo', 'keine gültige'],
    ['fremde Datei', JSON.stringify({ foo: 1 }), 'nicht aus dieser App'],
    ['null', 'null', 'nicht aus dieser App'],
    ['falsche Version', JSON.stringify({ ...valid(), version: 2 }), 'Version'],
    ['fehlende Liste', JSON.stringify({ ...valid(), days: undefined }), 'unvollständig'],
    ['Block ohne Start', JSON.stringify({ ...valid(), blocks: [{ day: '2026-12-21', end: 5 }] }), 'Zeitblock'],
    ['Ende vor Start', JSON.stringify({ ...valid(), blocks: [{ day: '2026-12-21', start: 9, end: 5 }] }), 'Zeitblock'],
    ['falsches Datum', JSON.stringify({ ...valid(), blocks: [{ day: '21.12.2026', start: 1, end: 5 }] }), 'Zeitblock'],
    [
      'zwei laufende Timer',
      JSON.stringify({ ...valid(), blocks: [{ day: '2026-12-21', start: 1, end: null }, { day: '2026-12-21', start: 2, end: null }] }),
      'mehrere laufende',
    ],
    ['falsche Abwesenheit', JSON.stringify({ ...valid(), days: [{ day: '2026-12-21', pause: false, absence: 'party' }] }), 'Tag'],
    ['unbekannte Einstellung', JSON.stringify({ ...valid(), settings: [{ key: 'hack', value: 1 }] }), 'Einstellung'],
    ['falscher Einstellungswert', JSON.stringify({ ...valid(), settings: [{ key: 'weeklyMin', value: 'viel' }] }), 'Einstellung'],
  ])('lehnt ab: %s', (_name, text, message) => {
    expect(() => parseBackup(text)).toThrow(message)
  })

  it('Dateiname', () => {
    expect(backupFileName('2026-12-21')).toBe('az-tracker-backup-2026-12-21.json')
  })
})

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
