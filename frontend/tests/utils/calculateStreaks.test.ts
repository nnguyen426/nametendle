import { describe, expect, it } from 'vitest'
import type { GameHistoryEntry } from '../../src/types/history'
import { calculateStreaks } from '../../src/utils/calculateStreaks'

function createGame(
  scheduledDate: string,
  overrides: Partial<GameHistoryEntry> = {}
): GameHistoryEntry {
  return {
    challengeNumber: 1,
    scheduledDate,
    prompt: 'Test Challenge',
    targetCount: 10,
    status: 'completed',
    startedAt: `${scheduledDate}T12:00:00Z`,
    finishedAt: `${scheduledDate}T12:00:30Z`,
    acceptedAnswers: Array.from(
      { length: 10 },
      (_, index) => `Answer ${index + 1}`
    ),
    elapsedTimeMs: 30_000,
    normalCompletionTimeMs: 30_000,
    hardCompletionTimeMs: null,
    ...overrides
  }
}

describe('calculateStreaks', () => {
  it('returns zero streaks when no games exist', () => {
    expect(calculateStreaks([], '2026-12-09')).toEqual({
      currentStreak: 0,
      highestStreak: 0
    })
  })

  it('starts a streak after the first completed game', () => {
    const games = [
      createGame('2026-12-09')
    ]

    expect(calculateStreaks(games, '2026-12-09')).toEqual({
      currentStreak: 1,
      highestStreak: 1
    })
  })

  it('increments the streak for consecutive completed days', () => {
    const games = [
      createGame('2026-12-07'),
      createGame('2026-12-08'),
      createGame('2026-12-09')
    ]

    expect(calculateStreaks(games, '2026-12-09')).toEqual({
      currentStreak: 3,
      highestStreak: 3
    })
  })

  it('preserves the streak when today has not been played', () => {
    const games = [
      createGame('2026-12-07'),
      createGame('2026-12-08')
    ]

    expect(calculateStreaks(games, '2026-12-09')).toEqual({
      currentStreak: 2,
      highestStreak: 2
    })
  })

  it('preserves the streak while today is in progress', () => {
    const games = [
      createGame('2026-12-08'),
      createGame('2026-12-09', {
        status: 'active',
        finishedAt: null,
        acceptedAnswers: ['Answer 1'],
        elapsedTimeMs: 3_000,
        normalCompletionTimeMs: null
      })
    ]

    expect(calculateStreaks(games, '2026-12-09')).toEqual({
      currentStreak: 1,
      highestStreak: 1
    })
  })

  it('resets the current streak after a missed day', () => {
    const games = [
      createGame('2026-12-06'),
      createGame('2026-12-07')
    ]

    expect(calculateStreaks(games, '2026-12-09')).toEqual({
      currentStreak: 0,
      highestStreak: 2
    })
  })

  it('preserves the highest streak after starting a new streak', () => {
    const games = [
      createGame('2026-12-04'),
      createGame('2026-12-05'),
      createGame('2026-12-06'),
      createGame('2026-12-08'),
      createGame('2026-12-09')
    ]

    expect(calculateStreaks(games, '2026-12-09')).toEqual({
      currentStreak: 2,
      highestStreak: 3
    })
  })

  it('breaks the streak when giving up before 10 answers', () => {
    const games = [
      createGame('2026-12-08'),
      createGame('2026-12-09', {
        status: 'gave-up',
        acceptedAnswers: ['Answer 1'],
        normalCompletionTimeMs: null
      })
    ]

    expect(calculateStreaks(games, '2026-12-09')).toEqual({
      currentStreak: 0,
      highestStreak: 1
    })
  })

  it.each(['active', 'gave-up', 'completed'] as const)(
    'counts the normal milestone in a %s hard mode game',
    status => {
      const games = [
        createGame('2026-12-08'),
        createGame('2026-12-09', {
          targetCount: 20,
          status,
          finishedAt: status === 'active'
            ? null
            : '2026-12-09T12:01:00Z',
          acceptedAnswers: Array.from(
            { length: status === 'completed' ? 20 : 10 },
            (_, index) => `Answer ${index + 1}`
          ),
          elapsedTimeMs: status === 'completed'
            ? 60_000
            : 30_000,
          hardCompletionTimeMs: status === 'completed'
            ? 60_000
            : null
        })
      ]

      expect(calculateStreaks(games, '2026-12-09')).toEqual({
        currentStreak: 2,
        highestStreak: 2
      })
    }
  )

  it('handles unordered and duplicate completed dates', () => {
    const games = [
      createGame('2026-12-09'),
      createGame('2026-12-07'),
      createGame('2026-12-08'),
      createGame('2026-12-08')
    ]

    expect(calculateStreaks(games, '2026-12-09')).toEqual({
      currentStreak: 3,
      highestStreak: 3
    })
  })

  it('ignores games scheduled after today', () => {
    const games = [
      createGame('2026-12-09'),
      createGame('2026-12-10')
    ]

    expect(calculateStreaks(games, '2026-12-09')).toEqual({
      currentStreak: 1,
      highestStreak: 1
    })
  })

  it('handles consecutive dates across a year boundary', () => {
    const games = [
      createGame('2026-12-31'),
      createGame('2027-01-01')
    ]

    expect(calculateStreaks(games, '2027-01-01')).toEqual({
      currentStreak: 2,
      highestStreak: 2
    })
  })

  it('handles consecutive dates during a leap year', () => {
    const games = [
      createGame('2028-02-28'),
      createGame('2028-02-29'),
      createGame('2028-03-01')
    ]

    expect(calculateStreaks(games, '2028-03-01')).toEqual({
      currentStreak: 3,
      highestStreak: 3
    })
  })

  it('handles consecutive dates across daylight saving changes', () => {
    const games = [
      createGame('2026-03-07'),
      createGame('2026-03-08'),
      createGame('2026-03-09')
    ]

    expect(calculateStreaks(games, '2026-03-09')).toEqual({
      currentStreak: 3,
      highestStreak: 3
    })
  })
})