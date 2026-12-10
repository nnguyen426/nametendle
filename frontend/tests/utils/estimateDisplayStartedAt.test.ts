import { describe, expect, it } from 'vitest'
import {
  estimateDisplayStartedAt
} from '../../src/utils/estimateDisplayStartedAt'

describe('estimateDisplayStartedAt', () => {
  it('uses the midpoint for an initial estimate', () => {
    expect(
      estimateDisplayStartedAt(
        5000,
        10_000,
        12_000
      )
    ).toBe(6000)
  })

  it('preserves an existing estimate within the valid range', () => {
    expect(
      estimateDisplayStartedAt(
        5000,
        10_000,
        12_000,
        5500
      )
    ).toBe(5500)
  })

  it('corrects an estimate that is too early', () => {
    expect(
      estimateDisplayStartedAt(
        5000,
        10_000,
        12_000,
        4000
      )
    ).toBe(5000)
  })

  it('corrects an estimate that is too late', () => {
    expect(
      estimateDisplayStartedAt(
        5000,
        10_000,
        12_000,
        8000
      )
    ).toBe(7000)
  })

  it('handles a request with no measurable latency', () => {
    expect(
      estimateDisplayStartedAt(
        5000,
        10_000,
        10_000
      )
    ).toBe(5000)
  })

  it('supports a session that started before the page loaded', () => {
    expect(
      estimateDisplayStartedAt(
        30_000,
        1000,
        1500
      )
    ).toBe(-28_750)
  })
})