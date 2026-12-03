import type { TargetCount } from './game'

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
}

export interface StartGameRequest {
  readonly challengeNumber: number
  readonly targetCount: TargetCount
}

export interface StartGameResponse {
  readonly sessionId: string
  readonly challengeNumber: number
  readonly prompt: string
  readonly targetCount: TargetCount
  readonly startedAt: string
  readonly expiresAt: string
}

export interface AcceptedAnswerResponse {
  readonly id: number
  readonly name: string
  readonly position: number
}

export interface SubmitAnswerRequest {
  readonly answer: string
}

export interface SessionProgressResponse {
  readonly sessionStatus: SessionStatus
  readonly targetCount: TargetCount
  readonly acceptedAnswers: readonly AcceptedAnswerResponse[]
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
  readonly challengeNumber: number
  readonly prompt: string
  readonly startedAt: string
  readonly expiresAt: string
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
  extends AcceptedAnswerResponse {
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

export interface SessionStatisticsResponse {
  readonly challengeNumber: number
  readonly normal: CompletionHistogramResponse
  readonly hard: CompletionHistogramResponse
  readonly answerPopularity: readonly AnswerPopularityResponse[]
  readonly mostCommonAnswers: readonly RankedAnswerResponse[]
  readonly rarestAnswers: readonly RankedAnswerResponse[]
}