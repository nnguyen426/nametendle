import type { StartGameResponse } from '../types/api'
import { estimateDisplayStartedAt } from './estimateDisplayStartedAt'

type SessionTiming = Pick<
  StartGameResponse,
  'startedAt' | 'elapsedTimeMs' | 'timing'
>

export function estimateScheduledDisplayStartedAt(
  session: SessionTiming,
  requestStartedAt: number,
  responseReceivedAt: number
): number {
  if (session.timing) {
    const startedAt = Date.parse(session.startedAt)

    const serverReceivedAt = Date.parse(
      session.timing.requestReceivedAt
    )

    const serverRespondedAt = Date.parse(
      session.timing.responseCreatedAt
    )

    if (
      Number.isFinite(startedAt) &&
      Number.isFinite(serverReceivedAt) &&
      Number.isFinite(serverRespondedAt) &&
      serverRespondedAt >= serverReceivedAt
    ) {
      const roundTripTime =
        responseReceivedAt - requestStartedAt

      const serverProcessingTime =
        serverRespondedAt - serverReceivedAt

      const networkRoundTripTime = Math.max(
        0,
        roundTripTime - serverProcessingTime
      )

      const estimatedResponseLatency =
        networkRoundTripTime / 2

      const timeUntilStartAtResponse =
        startedAt - serverRespondedAt

      return (
        responseReceivedAt -
        estimatedResponseLatency +
        timeUntilStartAtResponse
      )
    }
  }

  // Retain compatibility with responses that do not
  // provide server timing information.
  return estimateDisplayStartedAt(
    session.elapsedTimeMs,
    requestStartedAt,
    responseReceivedAt
  )
}