import { describe, expect, it } from 'vitest'
import { formatCountdown } from '../../src/utils/formatCountdown'

describe('formatCountdown', () => {
  it.each([
    [0, '00:00:00'],
    [-1000, '00:00:00'],
    [1, '00:00:01'],
    [999, '00:00:01'],
    [1000, '00:00:01'],
    [1001, '00:00:02'],
    [59_999, '00:01:00'],
    [60_000, '00:01:00'],
    [3_661_000, '01:01:01'],
    [90_000_000, '25:00:00']
  ])('formats %i milliseconds as %s', (input, expected) => {
    const actual = formatCountdown(input)

    expect(actual).toBe(expected)
  })
})