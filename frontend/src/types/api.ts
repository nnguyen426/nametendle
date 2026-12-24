import type { TargetCount } from './game'
import type { AcceptedAnswer } from './answer'

export type SessionStatus =
  | 'active'
  | 'completed'
  | 'gave-up'
  | 'expired'

export type SubmissionStatus =
  | 'correct'
  | 'incorrect'
  | 'duplicate'
  | 'closed'

export interface ChallengeMetadataResponse {
  readonly number: number
  readonly scheduledDate: string
}

export interface StartGameRequest {
  readonly challengeNumber: number
  readonly targetCount: TargetCount
}

export interface ServerTimingResponse {
  readonly requestReceivedAt: string
  readonly responseCreatedAt: string
}

export interface StartGameResponse {
  readonly sessionKey: string
  readonly challengeNumber: number
  readonly scheduledDate: string
  readonly prompt: string
  readonly targetCount: TargetCount
  readonly startedAt: string
  readonly expiresAt: string
  readonly elapsedTimeMs: number
  readonly timing?: ServerTimingResponse | null
}

export interface SubmitAnswerRequest {
  readonly answer: string
}

export interface SessionProgressResponse {
  readonly sessionStatus: SessionStatus
  readonly targetCount: TargetCount
  readonly acceptedAnswers: readonly AcceptedAnswer[]
  readonly correctCount: number
  readonly elapsedTimeMs: number
  readonly normalCompletionTimeMs: number | null
  readonly hardCompletionTimeMs: number | null
  readonly finishedAt: string | null
}

export interface SubmitAnswerResponse
  extends SessionProgressResponse {
  readonly status: SubmissionStatus
}

export interface GameSessionResponse
  extends SessionProgressResponse {
  readonly sessionKey: string
  readonly challengeNumber: number
  readonly scheduledDate: string
  readonly prompt: string
  readonly startedAt: string
  readonly expiresAt: string
  readonly timing?: ServerTimingResponse | null
}

export interface CompletionHistogramResponse {
  readonly targetCount: TargetCount
  readonly bucketSizeMs: number
  readonly counts: readonly number[]
  readonly unfinishedCount: number
  readonly completedCount: number
  readonly finalizedAttemptCount: number
  readonly completionRatePercent: number | null
}

export interface AnswerPopularityResponse
  extends AcceptedAnswer {
  readonly normalCount: number
  readonly hardCount: number
  readonly overallCount: number
  readonly normalPopularityPercent: number | null
  readonly hardPopularityPercent: number | null
  readonly overallPopularityPercent: number | null
}

export interface RankedAnswerResponse {
  readonly id: number
  readonly name: string
  readonly overallCount: number
  readonly overallPopularityPercent: number | null
}

export interface AnswerTimingResponse {
  readonly position: number
  readonly personalAnswer: string | null
  readonly personalIntervalMs: number | null
  readonly averageIntervalMs: number | null
  readonly otherPlayerCount: number
}

export interface SessionStatisticsResponse {
  readonly challengeNumber: number
  readonly normal: CompletionHistogramResponse
  readonly hard: CompletionHistogramResponse
  readonly answerPopularity: readonly AnswerPopularityResponse[]
  readonly answerTimings: readonly AnswerTimingResponse[]
  readonly mostCommonAnswers: readonly RankedAnswerResponse[]
  readonly rarestAnswers: readonly RankedAnswerResponse[]
}