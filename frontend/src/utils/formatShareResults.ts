import type { TargetCount } from '../types/game'
import { formatElapsedTime } from './formatElapsedTime'

interface ShareResultsData {
  challengeNumber: number
  targetCount: TargetCount
  correctCount: number
  normalCompletionTimeMs: number | null
  hardCompletionTimeMs: number | null
}

function formatCompletionTime(timeMs: number | null): string {
  return timeMs === null
    ? 'Incomplete'
    : formatElapsedTime(timeMs)
}

export function formatShareResults({
  challengeNumber,
  targetCount,
  correctCount,
  normalCompletionTimeMs,
  hardCompletionTimeMs
}: ShareResultsData): string {
  const isCompleted = correctCount === targetCount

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

  return lines.join('\n')
}