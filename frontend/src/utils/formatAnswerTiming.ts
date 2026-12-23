export function formatAnswerTiming(
  intervalMs: number | null
): string {
  if (intervalMs === null) {
    return '—'
  }

  const hours = Math.floor(
    intervalMs / 3_600_000
  )

  const minutes = Math.floor(
    (intervalMs % 3_600_000) / 60_000
  )

  const seconds = (
    (intervalMs % 60_000) / 1000
  ).toFixed(2)

  if (hours > 0) {
    return `${hours}h ${minutes}m ${seconds}s`
  }

  if (minutes > 0) {
    return `${minutes}m ${seconds}s`
  }

  return `${seconds} s`
}