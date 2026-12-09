import { describe, expect, it, vi } from 'vitest'
import {
  recordGameProgress,
  refreshGameHistory
} from '../../src/storage/gameHistoryStorage'
import type {
  HistorySession,
  PersonalGameHistory
} from '../../src/types/history'
import type {
  SessionProgressResponse
} from '../../src/types/api'

const STORAGE_KEY = 'nametendle:history:v1'

function createSession(
  overrides: Partial<HistorySession> = {}
): HistorySession {
  return {
    challengeNumber: 1,
    scheduledDate: '2026-12-09',
    prompt: 'Musical Instruments',
    targetCount: 10,
    startedAt: '2026-12-09T12:00:00Z',
    ...overrides
  }
}

function createProgress(
  count: number,
  overrides: Partial<SessionProgressResponse> = {}
): SessionProgressResponse {
  return {
    sessionStatus: count === 10
      ? 'completed'
      : 'active',
    targetCount: 10,
    acceptedAnswers: Array.from(
      { length: count },
      (_, index) => ({
        id: index + 1,
        name: `Answer ${index + 1}`,
        position: index + 1
      })
    ),
    correctCount: count,
    elapsedTimeMs: count * 3000,
    normalCompletionTimeMs: count >= 10
      ? 30_000
      : null,
    hardCompletionTimeMs: null,
    finishedAt: count === 10
      ? '2026-12-09T12:00:30Z'
      : null,
    ...overrides
  }
}

function readHistory(): PersonalGameHistory {
  const raw = window.localStorage.getItem(STORAGE_KEY)

  if (raw === null) {
    throw new Error('Game history was not stored')
  }

  return JSON.parse(raw) as PersonalGameHistory
}

describe('gameHistoryStorage', () => {
  it('creates empty history when refreshing for the first time', async () => {
    expect(
      await refreshGameHistory('2026-12-09')
    ).toBe(true)

    expect(readHistory()).toEqual({
      currentStreak: 0,
      highestStreak: 0,
      asOfDate: '2026-12-09',
      games: []
    })
  })

  it('records a newly started session', async () => {
    const session = createSession()

    expect(
      await recordGameProgress(session)
    ).toBe(true)

    const history = readHistory()

    expect(history.games).toHaveLength(1)

    expect(history.games[0]).toEqual({
      challengeNumber: 1,
      scheduledDate: '2026-12-09',
      prompt: 'Musical Instruments',
      targetCount: 10,
      status: 'active',
      startedAt: session.startedAt,
      finishedAt: null,
      acceptedAnswers: [],
      elapsedTimeMs: 0,
      normalCompletionTimeMs: null,
      hardCompletionTimeMs: null
    })
  })

  it('updates an existing session with newer progress', async () => {
    const session = createSession()

    await recordGameProgress(session)
    await recordGameProgress(session, createProgress(3))
    await recordGameProgress(session, createProgress(5))

    const history = readHistory()

    expect(history.games).toHaveLength(1)
    expect(history.games[0].acceptedAnswers).toHaveLength(5)
    expect(history.games[0].elapsedTimeMs).toBe(15_000)
    expect(history.currentStreak).toBe(0)
  })

  it('ignores outdated responses with fewer answers', async () => {
    const session = createSession()

    await recordGameProgress(session, createProgress(5))
    await recordGameProgress(session, createProgress(3))

    const history = readHistory()

    expect(history.games).toHaveLength(1)
    expect(history.games[0].acceptedAnswers).toHaveLength(5)
    expect(history.games[0].elapsedTimeMs).toBe(15_000)
  })

  it('ignores outdated elapsed times with the same answer count', async () => {
    const session = createSession()

    await recordGameProgress(
      session,
      createProgress(5, {
        elapsedTimeMs: 20_000
      })
    )

    await recordGameProgress(
      session,
      createProgress(5, {
        elapsedTimeMs: 15_000
      })
    )

    expect(
      readHistory().games[0].elapsedTimeMs
    ).toBe(20_000)
  })

  it('updates streaks when normal mode is completed', async () => {
    const session = createSession()

    await recordGameProgress(session)
    await recordGameProgress(session, createProgress(10))

    const history = readHistory()

    expect(history.currentStreak).toBe(1)
    expect(history.highestStreak).toBe(1)
    expect(history.games[0].status).toBe('completed')
    expect(history.games[0].normalCompletionTimeMs)
      .toBe(30_000)
  })

  it('preserves finalized results against stale responses', async () => {
    const session = createSession()

    await recordGameProgress(session, createProgress(10))

    const completed = readHistory()

    await recordGameProgress(session, createProgress(8))

    expect(readHistory()).toEqual(completed)
  })

  it('preserves the original game for the same date', async () => {
    const original = createSession()

    const replacement = createSession({
      startedAt: '2026-12-09T14:00:00Z'
    })

    await recordGameProgress(original, createProgress(3))
    await recordGameProgress(replacement, createProgress(5))

    const history = readHistory()

    expect(history.games).toHaveLength(1)
    expect(history.games[0].startedAt).toBe(original.startedAt)
    expect(history.games[0].acceptedAnswers).toHaveLength(3)
  })

  it('uses the scheduled date rather than the UTC start date', async () => {
    const session = createSession({
      scheduledDate: '2026-12-09',
      startedAt: '2026-12-10T05:59:00Z'
    })

    await recordGameProgress(session)

    const history = readHistory()

    expect(history.asOfDate).toBe('2026-12-09')

    expect(history.games[0].scheduledDate)
      .toBe('2026-12-09')
  })

  it('sorts games chronologically and calculates consecutive streaks', async () => {
    await recordGameProgress(
      createSession({
        challengeNumber: 2,
        scheduledDate: '2026-12-09'
      }),
      createProgress(10)
    )

    await recordGameProgress(
      createSession({
        challengeNumber: 1,
        scheduledDate: '2026-12-08',
        startedAt: '2026-12-08T12:00:00Z'
      }),
      createProgress(10, {
        finishedAt: '2026-12-08T12:00:30Z'
      })
    )

    const history = readHistory()

    expect(
      history.games.map(game => game.scheduledDate)
    ).toEqual([
      '2026-12-08',
      '2026-12-09'
    ])

    expect(history.currentStreak).toBe(2)
    expect(history.highestStreak).toBe(2)
    expect(history.asOfDate).toBe('2026-12-09')
  })

  it('records the normal milestone during hard mode', async () => {
    const session = createSession({
      targetCount: 20
    })

    await recordGameProgress(
      session,
      createProgress(10, {
        targetCount: 20,
        sessionStatus: 'active',
        finishedAt: null
      })
    )

    const history = readHistory()

    expect(history.currentStreak).toBe(1)
    expect(history.games[0].status).toBe('active')
    expect(history.games[0].normalCompletionTimeMs)
      .toBe(30_000)

    expect(history.games[0].hardCompletionTimeMs)
      .toBeNull()
  })

  it('resets an expired streak without deleting history', async () => {
    await recordGameProgress(
      createSession(),
      createProgress(10)
    )

    await refreshGameHistory('2026-12-10')

    expect(readHistory().currentStreak).toBe(1)

    await refreshGameHistory('2026-12-11')

    const history = readHistory()

    expect(history.currentStreak).toBe(0)
    expect(history.highestStreak).toBe(1)
    expect(history.games).toHaveLength(1)
    expect(history.asOfDate).toBe('2026-12-11')
  })

  it('does not move the history date backwards', async () => {
    await refreshGameHistory('2026-12-10')
    await refreshGameHistory('2026-12-09')

    expect(readHistory().asOfDate).toBe('2026-12-10')
  })

  it('rejects expired session responses', async () => {
    const result = await recordGameProgress(
      createSession(),
      createProgress(3, {
        sessionStatus: 'expired'
      })
    )

    expect(result).toBe(false)

    expect(
      window.localStorage.getItem(STORAGE_KEY)
    ).toBeNull()
  })

  it.each([
    '',
    'invalid-date',
    '2026-02-30',
    '2026-13-01'
  ])('rejects invalid scheduled date %s', async date => {
    const result = await recordGameProgress(
      createSession({
        scheduledDate: date
      })
    )

    expect(result).toBe(false)

    expect(
      window.localStorage.getItem(STORAGE_KEY)
    ).toBeNull()
  })

  it('rejects an invalid start timestamp', async () => {
    const result = await recordGameProgress(
      createSession({
        startedAt: 'invalid-timestamp'
      })
    )

    expect(result).toBe(false)
  })

  it('recovers from corrupted stored history', async () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      '{corrupted json'
    )

    expect(
      await recordGameProgress(createSession())
    ).toBe(true)

    expect(readHistory().games).toHaveLength(1)
  })

  it('recovers from structurally invalid stored history', async () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        currentStreak: -1,
        games: 'invalid'
      })
    )

    expect(
      await refreshGameHistory('2026-12-09')
    ).toBe(true)

    expect(readHistory()).toEqual({
      currentStreak: 0,
      highestStreak: 0,
      asOfDate: '2026-12-09',
      games: []
    })
  })

  it('handles unavailable browser storage', async () => {
    vi.spyOn(Storage.prototype, 'getItem')
      .mockImplementation(() => {
        throw new DOMException(
          'Storage access denied',
          'SecurityError'
        )
      })

    expect(
      await recordGameProgress(createSession())
    ).toBe(false)
  })

  it('handles storage write failures', async () => {
    vi.spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new DOMException(
          'Storage quota exceeded',
          'QuotaExceededError'
        )
      })

    expect(
      await recordGameProgress(createSession())
    ).toBe(false)
  })
})