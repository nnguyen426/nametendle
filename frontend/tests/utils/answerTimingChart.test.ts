import { describe, expect, it } from 'vitest'
import {
  createAnswerTimingChart,
  TIMING_CHART
} from '../../src/utils/answerTimingChart'

describe('createAnswerTimingChart', () => {
  it('preserves all twenty answer positions', () => {
    const chart = createAnswerTimingChart([])

    expect(chart.points).toHaveLength(20)
    expect(chart.points[0].position).toBe(1)
    expect(chart.points[19].position).toBe(20)

    expect(chart.points[0].personalY).toBeNull()
    expect(chart.points[0].averageY).toBeNull()
  })

  it('caps long timings visually without changing their actual values', () => {
    const chart = createAnswerTimingChart([
      {
        position: 1,
        personalAnswer: 'Piano',
        personalIntervalMs: 14_400_000,
        averageIntervalMs: 5000,
        otherPlayerCount: 3
      }
    ])

    expect(chart.axisMaximumMs).toBe(60_000)

    expect(chart.points[0].personalY)
      .toBe(TIMING_CHART.top)

    expect(chart.points[0].personalIntervalMs)
      .toBe(14_400_000)
  })

  it('does not connect personal timings across missing positions', () => {
    const chart = createAnswerTimingChart([
      {
        position: 1,
        personalAnswer: 'Piano',
        personalIntervalMs: 2000,
        averageIntervalMs: 3000,
        otherPlayerCount: 2
      },
      {
        position: 3,
        personalAnswer: 'Guitar',
        personalIntervalMs: 4000,
        averageIntervalMs: 5000,
        otherPlayerCount: 2
      }
    ])

    expect(chart.points[1].personalY).toBeNull()

    expect(chart.personalPath.match(/M /g))
      .toHaveLength(2)
  })
})