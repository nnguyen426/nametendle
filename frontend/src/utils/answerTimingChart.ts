import type { AnswerTimingResponse } from '../types/api'

export const TIMING_CHART = {
  width: 360,
  height: 280,
  left: 34,
  right: 350,
  top: 18,
  bottom: 244,
  answerCount: 20,
  maximumDisplayMs: 60_000
} as const

interface TimingChartPoint extends AnswerTimingResponse {
  readonly x: number
  readonly personalY: number | null
  readonly averageY: number | null
}

function createPath(
  points: readonly TimingChartPoint[],
  getY: (point: TimingChartPoint) => number | null
): string {
  let isDrawing = false

  return points.map(point => {
    const y = getY(point)

    if (y === null) {
      isDrawing = false
      return ''
    }

    const command = isDrawing ? 'L' : 'M'

    isDrawing = true

    return `${command} ${point.x} ${y}`
  }).join(' ')
}

export function createAnswerTimingChart(
  timings: readonly AnswerTimingResponse[]
) {
  const timingsByPosition = new Map(
    timings.map(timing => [timing.position, timing])
  )

  const values = timings.flatMap(timing => [
    timing.personalIntervalMs ?? 0,
    timing.averageIntervalMs ?? 0
  ])

  const maximumValue = Math.min(
    Math.max(0, ...values),
    TIMING_CHART.maximumDisplayMs
  )

  const axisStepMs =
    [1000, 2500, 5000, 10_000, 15_000]
      .find(step => step * 4 >= maximumValue)
    ?? 15_000

  const axisMaximumMs = axisStepMs * 4

  const ticksMs = Array.from(
    { length: 5 },
    (_, index) => index * axisStepMs
  )

  function getY(value: number | null): number | null {
    if (value === null) {
      return null
    }

    const displayValue = Math.min(
      value,
      TIMING_CHART.maximumDisplayMs
    )

    return (
      TIMING_CHART.bottom -
      displayValue / axisMaximumMs *
        (TIMING_CHART.bottom - TIMING_CHART.top)
    )
  }

  const points: TimingChartPoint[] = Array.from(
    { length: TIMING_CHART.answerCount },
    (_, index) => {
      const position = index + 1

      const timing = timingsByPosition.get(position) ?? {
        position,
        personalAnswer: null,
        personalIntervalMs: null,
        averageIntervalMs: null,
        otherPlayerCount: 0
      }

      return {
        ...timing,
        x: TIMING_CHART.left +
          index / (TIMING_CHART.answerCount - 1) *
          (TIMING_CHART.right - TIMING_CHART.left),
        personalY: getY(timing.personalIntervalMs),
        averageY: getY(timing.averageIntervalMs)
      }
    }
  )

  return {
    points,
    ticksMs,
    axisMaximumMs,
    personalPath: createPath(
      points,
      point => point.personalY
    ),
    averagePath: createPath(
      points,
      point => point.averageY
    )
  }
}