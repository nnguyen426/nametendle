import { describe, expect, it } from 'vitest'
import {
  estimateScheduledDisplayStartedAt
} from '../../src/utils/estimateScheduledDisplayStartedAt'

describe('estimateScheduledDisplayStartedAt', () => {
  it('excludes server processing time from estimated network latency', () => {
    const session = {
      startedAt: '2026-12-09T12:00:08Z',
      elapsedTimeMs: 0,
      timing: {
        requestReceivedAt: '2026-12-09T12:00:00Z',
        responseCreatedAt: '2026-12-09T12:00:05Z'
      }
    }

    expect(
      estimateScheduledDisplayStartedAt(
        session,
        1000,
        6400
      )
    ).toBe(9200)
  })

  it('supports a scheduled start in the future', () => {
    const session = {
      startedAt: '2026-12-09T12:00:03Z',
      elapsedTimeMs: 0,
      timing: {
        requestReceivedAt: '2026-12-09T12:00:00Z',
        responseCreatedAt: '2026-12-09T12:00:00Z'
      }
    }

    expect(
      estimateScheduledDisplayStartedAt(
        session,
        1000,
        1200
      )
    ).toBe(4100)
  })

  it('supports recovering a game that has already started', () => {
    const session = {
      startedAt: '2026-12-09T12:00:00Z',
      elapsedTimeMs: 10_000,
      timing: {
        requestReceivedAt: '2026-12-09T12:00:10Z',
        responseCreatedAt: '2026-12-09T12:00:10Z'
      }
    }

    expect(
      estimateScheduledDisplayStartedAt(
        session,
        20_000,
        20_200
      )
    ).toBe(10_100)
  })

  it('falls back to the original estimate when timing is unavailable', () => {
    expect(
      estimateScheduledDisplayStartedAt(
        {
          startedAt: '2026-12-09T12:00:00Z',
          elapsedTimeMs: 5000
        },
        10_000,
        12_000
      )
    ).toBe(6000)
  })
})