import { describe, expect, it } from 'vitest'
import { formatPopularity } from '../../src/utils/formatPopularity'

describe('formatPopularity', () => {
  it.each([
    [null, 0, '—'],
    [null, 5, '—'],
    [0, 0, '0%'],
    [0, 1, '<0.01%'],
    [0.01, 1, '0.01%'],
    [12.34, 10, '12.34%'],
    [50, 20, '50%'],
    [100, 40, '100%']
  ])(
    'formats percentage %s with count %i as %s',
    (percentage, count, expected) => {
      expect(
        formatPopularity(percentage, count)
      ).toBe(expected)
    }
  )
})