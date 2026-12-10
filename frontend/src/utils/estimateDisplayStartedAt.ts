export function estimateDisplayStartedAt(
  elapsedTimeMs: number,
  requestStartedAt: number,
  responseReceivedAt: number,
  previousDisplayStartedAt?: number
): number {
  const earliestStartedAt =
    requestStartedAt - elapsedTimeMs

  const latestStartedAt =
    responseReceivedAt - elapsedTimeMs

  const estimate =
    previousDisplayStartedAt ??
    (earliestStartedAt + latestStartedAt) / 2

  return Math.min(
    latestStartedAt,
    Math.max(earliestStartedAt, estimate)
  )
}