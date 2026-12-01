import type { Answer } from '../types/answer'
import type { GameResult, TargetCount } from '../types/game'

interface CreateGameResultOptions {
  challengeNumber: number
  targetCount: TargetCount
  status: GameResult['status']
  acceptedAnswers: readonly Answer[]
  startedAt: number
  finishedAt: number
  normalSplitTimeMs: number | null
}

export function createGameResult({
  challengeNumber,
  targetCount,
  status,
  acceptedAnswers,
  startedAt,
  finishedAt,
  normalSplitTimeMs
}: CreateGameResultOptions): GameResult {
  const elapsedTimeMs = finishedAt - startedAt
  const isHardMode = targetCount === 20
  const isCompleted = status === 'completed'

  const normalCompletionTimeMs = isHardMode
    ? normalSplitTimeMs
    : isCompleted
      ? elapsedTimeMs
      : null

  const hardCompletionTimeMs =
    isHardMode && isCompleted ? elapsedTimeMs : null

  return {
    challengeNumber,
    targetCount,
    status,
    acceptedAnswers: [...acceptedAnswers],
    finishedAt,
    elapsedTimeMs,
    normalCompletionTimeMs,
    hardCompletionTimeMs
  }
}