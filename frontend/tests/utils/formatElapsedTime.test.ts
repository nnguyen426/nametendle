import { describe, expect, it } from 'vitest'
import { formatElapsedTime } from '../../src/utils/formatElapsedTime'

describe('formatElapsedTime', () => {
  it.each([
    [0, '00:00.00'],
    [9, '00:00.00'],
    [10, '00:00.01'],
    [999, '00:00.99'],
    [1000, '00:01.00'],
    [1234, '00:01.23'],
    [59_999, '00:59.99'],
    [60_000, '01:00.00'],
    [123_456, '02:03.45'],
    [3_600_000, '60:00.00']
  ])('formats %i milliseconds as %s', (input, expected) => {
    expect(formatElapsedTime(input)).toBe(expected)
  })
})