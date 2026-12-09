import type { TargetCount } from './game'
import type { StartGameResponse } from './api'

export type HistorySession = Pick<
  StartGameResponse,
  | 'challengeNumber'
  | 'scheduledDate'
  | 'prompt'
  | 'targetCount'
  | 'startedAt'
>

export interface GameHistoryEntry {
  readonly challengeNumber: number
  readonly scheduledDate: string
  readonly prompt: string
  readonly targetCount: TargetCount
  readonly status: 'active' | 'completed' | 'gave-up'
  readonly startedAt: string
  readonly finishedAt: string | null
  readonly acceptedAnswers: readonly string[]
  readonly elapsedTimeMs: number
  readonly normalCompletionTimeMs: number | null
  readonly hardCompletionTimeMs: number | null
}

export interface PersonalGameHistory {
  readonly currentStreak: number
  readonly highestStreak: number
  readonly asOfDate: string
  readonly games: readonly GameHistoryEntry[]
}