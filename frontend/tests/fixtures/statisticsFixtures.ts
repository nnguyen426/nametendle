import type {
  CompletionHistogramResponse,
  SessionStatisticsResponse
} from '../../src/types/api'
import type {
  GameResult,
  TargetCount
} from '../../src/types/game'

export function createHistogram(
  targetCount: TargetCount,
  overrides: Partial<CompletionHistogramResponse> = {}
): CompletionHistogramResponse {
  const isHardMode = targetCount === 20

  return {
    targetCount,
    bucketSizeMs: isHardMode ? 30_000 : 15_000,
    counts: [
      ...(isHardMode ? [0, 1, 3] : [1, 2, 7]),
      ...Array<number>(10).fill(0)
    ],
    unfinishedCount: isHardMode ? 1 : 2,
    completedCount: isHardMode ? 4 : 10,
    finalizedAttemptCount: isHardMode ? 5 : 12,
    completionRatePercent: isHardMode ? 80 : 83.33,
    ...overrides
  }
}

export function createStatistics(
  overrides: Partial<SessionStatisticsResponse> = {}
): SessionStatisticsResponse {
  return {
    challengeNumber: 42,
    normal: createHistogram(10),
    hard: createHistogram(20),
    answerPopularity: [],
    answerTimings: [],
    mostCommonAnswers: [
      {
        id: 1,
        name: 'Piano',
        overallCount: 8,
        overallPopularityPercent: 80
      },
      {
        id: 2,
        name: 'Guitar',
        overallCount: 6,
        overallPopularityPercent: 60
      }
    ],
    rarestAnswers: [
      {
        id: 3,
        name: 'Theremin',
        overallCount: 1,
        overallPopularityPercent: 10
      },
      {
        id: 4,
        name: 'Harp',
        overallCount: 2,
        overallPopularityPercent: 20
      }
    ],
    ...overrides
  }
}

export function createGameResult(
  overrides: Partial<GameResult> = {}
): GameResult {
  const targetCount = overrides.targetCount ?? 10
  const isHardMode = targetCount === 20

  return {
    challengeNumber: 42,
    targetCount,
    status: 'completed',
    acceptedAnswers: Array.from(
      { length: targetCount },
      (_, index) => ({
        id: index + 1,
        name: `Answer ${index + 1}`,
        position: index + 1
      })
    ),
    elapsedTimeMs: isHardMode ? 60_000 : 30_000,
    normalCompletionTimeMs: 30_000,
    hardCompletionTimeMs: isHardMode ? 60_000 : null,
    ...overrides
  }
}