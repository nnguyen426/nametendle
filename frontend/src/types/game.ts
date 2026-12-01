import type { Answer } from './answer'

export type TargetCount = 10 | 20

export interface GameSettings {
  targetCount: TargetCount
  hideTimer: boolean
  darkMode: boolean
}

export interface GameResult {
  readonly challengeNumber: number
  readonly targetCount: TargetCount
  readonly status: 'completed' | 'gave-up'
  readonly acceptedAnswers: readonly Answer[]
  readonly finishedAt: number
  readonly elapsedTimeMs: number
  readonly normalCompletionTimeMs: number | null
  readonly hardCompletionTimeMs: number | null
}