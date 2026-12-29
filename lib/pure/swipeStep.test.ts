import { describe, expect, it } from 'vitest'
import { dividerSuffixes, partAt, stepValue } from './swipeStep'

describe('stepValue', () => {
  it('moves one part without carrying into the next', () => {
    expect(stepValue('time', '01:59:30', 1, 1)).toBe('01:00:30')
    expect(stepValue('pace', '05:00', 1, -1)).toBe('05:59')
    expect(stepValue('distance', '21.10', 1, -1)).toBe('21.09')
    expect(stepValue('speed', '9.99', 1, 1)).toBe('9.00')
  })

  it('stops the leftmost part at its limits', () => {
    expect(stepValue('distance', '0.50', 0, -3)).toBe('0.50')
    expect(stepValue('pace', '20:00', 0, 5)).toBe('20:00')
    expect(stepValue('time', '', 0, 200)).toBe('99:00:00')
  })

  it('starts from empty and returns to empty at all zeros', () => {
    expect(stepValue('pace', '', 0, 5)).toBe('05:00')
    expect(stepValue('distance', '1.00', 0, -1)).toBe('')
  })
})

describe('partAt', () => {
  it('picks the part from the distance to the right edge', () => {
    expect([10, 100, 190].map((x) => partAt(x, [150, 70]))).toEqual([2, 1, 0])
  })

  it('splits the shown text at each separator', () => {
    expect(dividerSuffixes('time', '00:00:00').map((d) => d.after)).toEqual(['00:00', '00'])
    expect(dividerSuffixes('distance', '00.00').map((d) => d.after)).toEqual(['00'])
  })
})
