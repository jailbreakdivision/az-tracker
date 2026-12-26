/**
 * Liest eine Dauer aus einer Eingabe: "32", "32:30", "32,5", "-1:15".
 * Ergebnis in Minuten, oder null bei ungültiger Eingabe.
 */
export function parseDuration(text: string, allowNegative = false): number | null {
  const m = text.trim().match(/^([+\-−–])?\s*(\d{1,4})(?::(\d{1,2})|[.,](\d{1,2}))?$/)
  if (!m) return null
  const negative = m[1] !== undefined && m[1] !== '+'
  if (negative && !allowNegative) return null
  let minutes = Number(m[2]) * 60
  if (m[3] !== undefined) {
    if (Number(m[3]) > 59) return null
    minutes += Number(m[3])
  } else if (m[4] !== undefined) {
    minutes += Math.round(Number(`0.${m[4]}`) * 60)
  }
  return negative && minutes !== 0 ? -minutes : minutes
}
