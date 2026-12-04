import type { GameHistoryEntry } from '../types/history'

const MILLISECONDS_PER_DAY = 86_400_000

interface Streaks {
  currentStreak: number
  highestStreak: number
}

export function calculateStreaks(
  games: readonly GameHistoryEntry[],
  today: string
): Streaks {
  const completedDays = [
    ...new Set(
      games
        .filter(game =>
          game.normalCompletionTimeMs !== null &&
          game.scheduledDate <= today
        )
        .map(game => game.scheduledDate)
    )
  ].sort()

  let previousDay: number | null = null
  let streak = 0
  let highestStreak = 0

  for (const date of completedDays) {
    const day = Date.parse(date) / MILLISECONDS_PER_DAY

    streak =
      previousDay !== null && day === previousDay + 1
        ? streak + 1
        : 1

    highestStreak = Math.max(highestStreak, streak)
    previousDay = day
  }

  const todayNumber =
    Date.parse(today) / MILLISECONDS_PER_DAY

  const failedToday = games.some(game =>
    game.scheduledDate === today &&
    game.status === 'gave-up' &&
    game.normalCompletionTimeMs === null
  )

  const currentStreak =
    !failedToday &&
    previousDay !== null &&
    (
      previousDay === todayNumber ||
      previousDay === todayNumber - 1
    )
      ? streak
      : 0

  return {
    currentStreak,
    highestStreak
  }
}