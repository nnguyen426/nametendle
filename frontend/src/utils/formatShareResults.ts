import type { GameResult } from '../types/game'
import { formatElapsedTime } from './formatElapsedTime'

function formatCompletionTime(timeMs: number | null): string {
  return timeMs === null
    ? 'Incomplete'
    : formatElapsedTime(timeMs)
}

export function formatShareResults({
  challengeNumber,
  targetCount,
  acceptedAnswers,
  status,
  normalCompletionTimeMs,
  hardCompletionTimeMs
}: GameResult): string {
  const correctCount = acceptedAnswers.length
  const isCompleted = status === 'completed'

  const outcomeIcon = isCompleted
    ? '✅'
    : normalCompletionTimeMs !== null
      ? '🟨'
      : '❌'

  const lines = [
    `NameTendle #${challengeNumber}`,
    '',
    `${outcomeIcon} ${correctCount}/${targetCount} answers`,
    `⏱️ Normal: ${formatCompletionTime(normalCompletionTimeMs)}`
  ]

  if (targetCount === 20) {
    lines.push(
      `⏱️ Hard: ${formatCompletionTime(hardCompletionTimeMs)}`
    )
  }

  lines.push(
    '',
    'https://nametendle.onrender.com'
  )

  return lines.join('\n')
}