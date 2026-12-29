/**
 * Sliding a number up or down. Each part of a value (hours, minutes, the decimals...) steps on its own,
 * with no carry into its neighbours. Nothing here computes: the result goes through the same edit path as typing.
 */

import type { Field } from './calculator'

interface Format {
  separator: ':' | '.'
  /** Highest value of each part, left to right. */
  max: readonly number[]
}

const FORMATS: Record<Field, Format> = {
  time: { separator: ':', max: [99, 59, 59] },
  distance: { separator: '.', max: [99, 99] },
  speed: { separator: '.', max: [99, 99] },
  pace: { separator: ':', max: [20, 59] },
}

/** The shown text as its parts, left to right. */
export function splitParts(field: Field, shown: string): { separator: string; parts: string[] } {
  const { separator } = FORMATS[field]
  return { separator, parts: shown.split(separator) }
}

/** Which part is under the finger. `dividers` are the distances of each separator from the right edge. */
export function partAt(fromRight: number, dividers: readonly number[]): number {
  return dividers.filter((divider) => fromRight < divider).length
}

/** The shown text split at its separators, as widths are measured from the right edge. */
export function dividerSuffixes(field: Field, shown: string): { after: string; separator: string }[] {
  const { separator } = FORMATS[field]
  const parts = shown.split(separator)
  return parts.slice(1).map((_, i) => ({ after: parts.slice(i + 1).join(separator), separator }))
}

/**
 * Move one part by `steps`. The leftmost part stops at its limits, so a slide past zero never jumps to 99.
 * The other parts wrap around. All zeros becomes empty, so the placeholder shows, as after a reset.
 */
export function stepValue(field: Field, value: string, part: number, steps: number): string {
  const { separator, max } = FORMATS[field]
  const read = value.split(separator)
  const parts = max.map((_, i) => parseInt(read[i] ?? '') || 0)
  const limit = max[part]
  if (limit === undefined) return value
  const moved = (parts[part] ?? 0) + steps
  const size = limit + 1
  parts[part] = part === 0 ? Math.min(limit, Math.max(0, moved)) : ((moved % size) + size) % size
  if (parts.every((n) => n === 0)) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return separator === ':' ? parts.map(pad).join(':') : `${parts[0]}.${pad(parts[1] ?? 0)}`
}
