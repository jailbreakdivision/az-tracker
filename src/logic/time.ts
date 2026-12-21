// Reine Rechenfunktionen ohne Datenbank und ohne Oberfläche.
// Alles hier ist durch automatische Tests abgesichert.

export interface Block {
  id?: number
  /** Kalendertag, zu dem der Block zählt, als "JJJJ-MM-TT" (Tag des Starts) */
  day: string
  /** Startzeitpunkt in Millisekunden seit 1970 */
  start: number
  /** Endzeitpunkt, oder null solange der Timer läuft */
  end: number | null
}

const pad = (n: number) => String(n).padStart(2, '0')

/** Kalendertag in Ortszeit als "JJJJ-MM-TT" */
export function dayKey(ts: number | Date): string {
  const d = new Date(ts)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Dauer eines Blocks in Millisekunden. Läuft er noch, zählt er bis "now". */
export function blockMs(b: Block, now: number): number {
  return Math.max(0, (b.end ?? now) - b.start)
}

/** Summe mehrerer Blöcke in Millisekunden */
export function sumMs(blocks: Block[], now: number): number {
  return blocks.reduce((s, b) => s + blockMs(b, now), 0)
}

/** "8:05" – Stunden und Minuten, Sekunden werden abgeschnitten */
export function formatHM(ms: number): string {
  const min = Math.floor(Math.max(0, ms) / 60000)
  return `${Math.floor(min / 60)}:${pad(min % 60)}`
}

/** "08:05:09" – für die große Timer-Anzeige */
export function formatHMS(ms: number): string {
  const s = Math.floor(Math.max(0, ms) / 1000)
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`
}

/** Uhrzeit "08:05" in Ortszeit */
export function formatClock(ts: number): string {
  const d = new Date(ts)
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}
