import type { AcceptedAnswer } from '../../src/types/answer'
import type { GameSessionResponse } from '../../src/types/api'

export function createAcceptedAnswers(
  count: number
): AcceptedAnswer[] {
  return Array.from(
    { length: count },
    (_, index) => ({
      id: index + 1,
      name: `Answer ${index + 1}`,
      position: index + 1
    })
  )
}

export function createSessionResponse(
  count = 3,
  overrides: Partial<GameSessionResponse> = {}
): GameSessionResponse {
  const targetCount = overrides.targetCount ?? 10

  const sessionStatus =
    overrides.sessionStatus ??
    (count === targetCount ? 'completed' : 'active')

  const startedAt = '2026-12-09T12:00:00Z'
  const elapsedTimeMs = count * 3000

  return {
    sessionKey: 'test-session-key',
    challengeNumber: 42,
    scheduledDate: '2026-12-09',
    prompt: 'Musical Instruments',
    targetCount,
    sessionStatus,
    startedAt,
    expiresAt: '2026-12-10T12:00:00Z',
    acceptedAnswers: createAcceptedAnswers(count),
    correctCount: count,
    elapsedTimeMs,
    normalCompletionTimeMs:
      count >= 10 ? 30_000 : null,
    hardCompletionTimeMs:
      count >= 20 ? 60_000 : null,
    finishedAt:
      sessionStatus === 'completed' ||
      sessionStatus === 'gave-up'
        ? new Date(
            Date.parse(startedAt) + elapsedTimeMs
          ).toISOString()
        : null,
    ...overrides
  }
}