import {
  act,
  renderHook
} from '@testing-library/react'
import {
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest'
import { useGameSession } from '../../src/hooks/useGameSession'
import {
  submitAnswer,
  giveUp,
  getCurrentSession
} from '../../src/api/nameTendleApi'
import { ApiError } from '../../src/api/ApiError'
import { recordGameProgress } from '../../src/storage/gameHistoryStorage'
import type {
  GameSessionResponse,
  SessionProgressResponse,
  SubmitAnswerResponse,
  SubmissionStatus
} from '../../src/types/api'
import type { TargetCount } from '../../src/types/game'
import type { HistorySession } from '../../src/types/history'
import {
  createSessionResponse
} from '../fixtures/sessionFixtures'
import {
  createDeferredPromise
} from '../fixtures/deferredPromise'
import {
  MAX_PENDING_ANSWERS,
  MAX_CONCURRENT_SUBMISSIONS
} from '../../src/utils/answerSubmissionQueue'

vi.mock('../../src/api/nameTendleApi', () => ({
  submitAnswer: vi.fn(),
  giveUp: vi.fn(),
  getCurrentSession: vi.fn()
}))

vi.mock('../../src/storage/gameHistoryStorage', () => ({
  recordGameProgress: vi.fn()
}))

const submitAnswerMock = vi.mocked(submitAnswer)
const giveUpMock = vi.mocked(giveUp)
const getSessionMock = vi.mocked(getCurrentSession)
const recordProgressMock = vi.mocked(recordGameProgress)

const SESSION_KEY = 'test-session-key'
const STARTED_AT = 10_000

beforeEach(() => {
  submitAnswerMock.mockReset()
  giveUpMock.mockReset()
  getSessionMock.mockReset()

  recordProgressMock.mockReset()
  recordProgressMock.mockResolvedValue(true)

  vi.spyOn(performance, 'now')
    .mockReturnValue(100_000)

  vi.setSystemTime(
    new Date('2026-12-09T12:00:00Z')
  )
})

function renderSession(
  initialProgress: SessionProgressResponse | null = null,
  targetCount: TargetCount = 10
) {
  const historySession: HistorySession = {
    challengeNumber: 42,
    scheduledDate: '2026-12-09',
    prompt: 'Musical Instruments',
    targetCount,
    startedAt: '2026-12-09T12:00:00Z'
  }

  return {
    ...renderHook(() =>
      useGameSession({
        sessionKey: SESSION_KEY,
        challengeNumber: 42,
        startedAt: STARTED_AT,
        expiresAt: '2026-12-10T12:00:00Z',
        initialProgress,
        historySession
      })
    ),
    historySession
  }
}

function createSubmission(
  count: number,
  status: SubmissionStatus = 'correct',
  overrides: Partial<SessionProgressResponse> = {}
): SubmitAnswerResponse {
  return {
    ...createSessionResponse(count, overrides),
    status
  }
}

function requireSubmission(
  submission: Promise<SubmitAnswerResponse | null> | null,
): Promise<SubmitAnswerResponse | null> {
  if (submission === null) {
    throw new Error('Expected the answer to be queued.')
  }

  return submission
}

describe('useGameSession initialization', () => {
  it('initializes a new game with no accepted answers', () => {
    const { result } = renderSession()

    expect(result.current.acceptedAnswers)
      .toEqual([])

    expect(result.current.gameResult).toBeNull()

    expect(result.current.displayStartedAt)
      .toBe(STARTED_AT)

    expect(result.current.isFinished).toBe(false)
    expect(result.current.isBusy).toBe(false)
    expect(result.current.isUnavailable).toBe(false)
    expect(result.current.requiresRecovery).toBe(false)

    expect(result.current.pendingAction).toBeNull()
    expect(result.current.errorMessage).toBeNull()
    expect(result.current.recoveryNotice).toBeNull()

    expect(submitAnswerMock).not.toHaveBeenCalled()
    expect(getSessionMock).not.toHaveBeenCalled()
  })

  it('initializes a recovered active game with existing progress', () => {
    const progress = createSessionResponse(5)

    const { result } = renderSession(progress)

    expect(result.current.acceptedAnswers)
      .toEqual(progress.acceptedAnswers)

    expect(result.current.gameResult).toBeNull()
    expect(result.current.isFinished).toBe(false)

    expect(result.current.displayStartedAt)
      .toBe(STARTED_AT)
  })

  it.each([
    [10, 'completed'],
    [4, 'gave-up']
  ] as const)(
    'initializes a recovered game with %i answers and status %s',
    (count, status) => {
      const progress = createSessionResponse(count, {
        sessionStatus: status
      })

      const { result } = renderSession(progress)

      expect(result.current.isFinished).toBe(true)

      expect(result.current.acceptedAnswers)
        .toEqual(progress.acceptedAnswers)

      expect(result.current.gameResult).toEqual({
        challengeNumber: 42,
        targetCount: 10,
        status,
        acceptedAnswers: progress.acceptedAnswers,
        elapsedTimeMs: progress.elapsedTimeMs,
        normalCompletionTimeMs:
          progress.normalCompletionTimeMs,
        hardCompletionTimeMs:
          progress.hardCompletionTimeMs
      })
    }
  )
})

describe('useGameSession gameplay operations', () => {
  it.each([
    '',
    '   '
  ])('ignores empty or whitespace-only input: %j', async input => {
    const { result } = renderSession()

    await act(async () => {
      expect(
        await result.current.submitAnswer(input)
      ).toBeNull()
    })

    expect(submitAnswerMock)
      .not.toHaveBeenCalled()

    expect(recordProgressMock)
      .not.toHaveBeenCalled()

    expect(result.current.isBusy).toBe(false)
    expect(result.current.acceptedAnswers).toEqual([])
  })

  it('applies correct answers and synchronizes the timer', async () => {
    const response = createSubmission(1)

    submitAnswerMock.mockResolvedValue(response)

    const { result, historySession } = renderSession()

    await act(async () => {
      expect(
        await result.current.submitAnswer('Piano')
      ).toEqual(response)
    })

    expect(submitAnswerMock).toHaveBeenCalledWith(
      SESSION_KEY,
      { answer: 'Piano' },
      expect.any(AbortSignal)
    )

    expect(result.current.acceptedAnswers)
      .toEqual(response.acceptedAnswers)

    expect(result.current.displayStartedAt)
      .toBe(100_000 - response.elapsedTimeMs)

    expect(result.current.isFinished).toBe(false)
    expect(result.current.isBusy).toBe(false)
    expect(result.current.pendingAction).toBeNull()
    expect(result.current.errorMessage).toBeNull()

    expect(recordProgressMock)
      .toHaveBeenCalledOnce()

    expect(recordProgressMock).toHaveBeenCalledWith(
      historySession,
      response
    )
  })

  it.each([
    'incorrect',
    'duplicate'
  ] as const)(
    'preserves accepted answers after a %s submission',
    async status => {
      const initialProgress = createSessionResponse(3)

      const response = createSubmission(3, status, {
        elapsedTimeMs: 12_000
      })

      submitAnswerMock.mockResolvedValue(response)

      const { result } = renderSession(initialProgress)

      await act(async () => {
        expect(
          await result.current.submitAnswer('Test answer')
        ).toEqual(response)
      })

      expect(result.current.acceptedAnswers)
        .toEqual(initialProgress.acceptedAnswers)

      expect(result.current.acceptedAnswers)
        .toHaveLength(3)

      expect(result.current.displayStartedAt)
        .toBe(88_000)

      expect(result.current.isFinished).toBe(false)
      expect(result.current.isBusy).toBe(false)
      expect(result.current.errorMessage).toBeNull()
    }
  )

  it('finalizes normal mode and prevents further gameplay operations', async () => {
    const initialProgress = createSessionResponse(9)
    const response = createSubmission(10)

    submitAnswerMock.mockResolvedValue(response)

    const { result } = renderSession(initialProgress)

    await act(async () => {
      await result.current.submitAnswer('Final answer')
    })

    expect(result.current.isFinished).toBe(true)

    expect(result.current.acceptedAnswers)
      .toHaveLength(10)

    expect(result.current.gameResult).toEqual({
      challengeNumber: 42,
      targetCount: 10,
      status: 'completed',
      acceptedAnswers: response.acceptedAnswers,
      elapsedTimeMs: 30_000,
      normalCompletionTimeMs: 30_000,
      hardCompletionTimeMs: null
    })

    await act(async () => {
      expect(
        await result.current.submitAnswer('Extra answer')
      ).toBeNull()

      expect(
        await result.current.giveUp()
      ).toBeNull()
    })

    expect(submitAnswerMock)
      .toHaveBeenCalledOnce()

    expect(giveUpMock)
      .not.toHaveBeenCalled()

    expect(recordProgressMock)
      .toHaveBeenCalledOnce()
  })

  it('continues hard mode after 10 answers and finishes after 20', async () => {
    const initialProgress = createSessionResponse(9, {
      targetCount: 20
    })

    const halfway = createSubmission(10, 'correct', {
      targetCount: 20
    })

    const completed = createSubmission(20, 'correct', {
      targetCount: 20
    })

    submitAnswerMock
      .mockResolvedValueOnce(halfway)
      .mockResolvedValueOnce(completed)

    const {
      result,
      historySession
    } = renderSession(initialProgress, 20)

    await act(async () => {
      await result.current.submitAnswer('Answer 10')
    })

    expect(result.current.acceptedAnswers)
      .toHaveLength(10)

    expect(result.current.isFinished).toBe(false)
    expect(result.current.gameResult).toBeNull()

    expect(recordProgressMock).toHaveBeenCalledWith(
      historySession,
      halfway
    )

    await act(async () => {
      await result.current.submitAnswer('Answer 20')
    })

    expect(result.current.acceptedAnswers)
      .toHaveLength(20)

    expect(result.current.isFinished).toBe(true)

    expect(result.current.gameResult).toEqual({
      challengeNumber: 42,
      targetCount: 20,
      status: 'completed',
      acceptedAnswers: completed.acceptedAnswers,
      elapsedTimeMs: 60_000,
      normalCompletionTimeMs: 30_000,
      hardCompletionTimeMs: 60_000
    })

    expect(recordProgressMock)
      .toHaveBeenCalledTimes(2)
  })

  it('finalizes the game when giving up', async () => {
    const initialProgress = createSessionResponse(4)

    const response = createSessionResponse(4, {
      sessionStatus: 'gave-up'
    })

    const request =
      createDeferredPromise<GameSessionResponse>()

    giveUpMock.mockReturnValue(request.promise)

    const {
      result,
      historySession
    } = renderSession(initialProgress)

    let operation!: Promise<GameSessionResponse | null>

    act(() => {
      operation = result.current.giveUp()
    })

    expect(result.current.pendingAction).toBe('give-up')
    expect(result.current.isBusy).toBe(true)
    expect(result.current.isFinished).toBe(false)

    expect(giveUpMock).toHaveBeenCalledWith(
      SESSION_KEY,
      expect.any(AbortSignal)
    )

    await act(async () => {
      request.resolve(response)

      expect(await operation).toEqual(response)
    })

    expect(result.current.isFinished).toBe(true)
    expect(result.current.isBusy).toBe(false)
    expect(result.current.pendingAction).toBeNull()

    expect(result.current.gameResult).toMatchObject({
      status: 'gave-up',
      elapsedTimeMs: 12_000,
      normalCompletionTimeMs: null,
      hardCompletionTimeMs: null
    })

    expect(result.current.acceptedAnswers)
      .toHaveLength(4)

    expect(recordProgressMock).toHaveBeenCalledWith(
      historySession,
      response
    )
  })

  it('allows overlapping submissions without reverting newer progress', async () => {
    const firstRequest =
      createDeferredPromise<SubmitAnswerResponse>()

    const secondRequest =
      createDeferredPromise<SubmitAnswerResponse>()

    submitAnswerMock
      .mockReturnValueOnce(firstRequest.promise)
      .mockReturnValueOnce(secondRequest.promise)

    const { result } = renderSession()

    let firstOperation!: Promise<SubmitAnswerResponse | null>
    let secondOperation!: Promise<SubmitAnswerResponse | null>

    act(() => {
      firstOperation = requireSubmission(
        result.current.submitAnswer('Piano')
      )

      secondOperation = requireSubmission(
        result.current.submitAnswer('Guitar')
      )
    })

    expect(submitAnswerMock).toHaveBeenCalledTimes(2)

    expect(result.current.isBusy).toBe(true)

    expect(result.current.pendingAction)
      .toBe('submit')

    expect(result.current.pendingSubmissionCount)
      .toBe(2)

    // Giving up is blocked while answers are pending.
    await act(async () => {
      expect(
        await result.current.giveUp()
      ).toBeNull()
    })

    expect(giveUpMock).not.toHaveBeenCalled()

    const firstResponse = createSubmission(1)
    const secondResponse = createSubmission(2)

    // The newer response arrives before the older response.
    await act(async () => {
      secondRequest.resolve(secondResponse)

      expect(await secondOperation)
        .toEqual(secondResponse)
    })

    expect(result.current.acceptedAnswers)
      .toEqual(secondResponse.acceptedAnswers)

    expect(result.current.isBusy).toBe(true)

    expect(result.current.pendingSubmissionCount)
      .toBe(1)

    // The older response must not overwrite newer progress.
    await act(async () => {
      firstRequest.resolve(firstResponse)

      expect(await firstOperation)
        .toEqual(firstResponse)
    })

    expect(result.current.acceptedAnswers)
      .toEqual(secondResponse.acceptedAnswers)

    expect(result.current.isBusy).toBe(false)
    expect(result.current.pendingAction).toBeNull()

    expect(result.current.pendingSubmissionCount)
      .toBe(0)
  })

  it('limits concurrent requests and resumes queued submissions as capacity becomes available', async () => {
    const requests = Array.from(
      { length: MAX_PENDING_ANSWERS },
      () => createDeferredPromise<SubmitAnswerResponse>()
    )

    for (const request of requests) {
      submitAnswerMock.mockReturnValueOnce(request.promise)
    }

    const { result } = renderSession()

    const operations: Promise<SubmitAnswerResponse | null>[] = []

    act(() => {
      for (let index = 0; index < MAX_PENDING_ANSWERS; index++) {
        operations.push(
          requireSubmission(
            result.current.submitAnswer(`Answer ${index + 1}`)
          )
        )
      }
    })

    expect(result.current.pendingSubmissionCount)
      .toBe(MAX_PENDING_ANSWERS)

    expect(result.current.isQueueFull).toBe(true)

    expect(submitAnswerMock)
      .toHaveBeenCalledTimes(MAX_CONCURRENT_SUBMISSIONS)

    act(() => {
      expect(
        result.current.submitAnswer('Extra answer')
      ).toBeNull()
    })

    // Return incorrect responses to avoid completing the game.
    const response = createSubmission(0, 'incorrect')

    await act(async () => {
      requests[0].resolve(response)
      await operations[0]
    })

    expect(result.current.isQueueFull).toBe(false)

    expect(result.current.pendingSubmissionCount)
      .toBe(MAX_PENDING_ANSWERS - 1)

    expect(submitAnswerMock)
      .toHaveBeenCalledTimes(MAX_CONCURRENT_SUBMISSIONS + 1)

    // Drain the remaining requests.
    await act(async () => {
      for (const request of requests.slice(1)) {
        request.resolve(response)
      }

      await Promise.all(operations)
    })

    expect(submitAnswerMock)
      .toHaveBeenCalledTimes(MAX_PENDING_ANSWERS)

    expect(result.current.pendingSubmissionCount).toBe(0)
    expect(result.current.isQueueFull).toBe(false)
    expect(result.current.isBusy).toBe(false)
  })

  it('cancels waiting submissions after completion and ignores older responses', async () => {
    const requests = Array.from(
      { length: MAX_CONCURRENT_SUBMISSIONS },
      () => createDeferredPromise<SubmitAnswerResponse>()
    )

    for (const request of requests) {
      submitAnswerMock.mockReturnValueOnce(request.promise)
    }

    const { result } = renderSession(
      createSessionResponse(9)
    )

    const operations: Promise<SubmitAnswerResponse | null>[] = []

    act(() => {
      for (
        let index = 0;
        index < MAX_CONCURRENT_SUBMISSIONS + 1;
        index++
      ) {
        operations.push(
          requireSubmission(
            result.current.submitAnswer(`Guess ${index + 1}`)
          )
        )
      }
    })

    expect(submitAnswerMock)
      .toHaveBeenCalledTimes(MAX_CONCURRENT_SUBMISSIONS)

    const completed = createSubmission(10)

    await act(async () => {
      requests[0].resolve(completed)
      await operations[0]
    })

    expect(result.current.isFinished).toBe(true)

    expect(result.current.gameResult?.status)
      .toBe('completed')

    expect(result.current.acceptedAnswers)
      .toHaveLength(10)

    // The unsent submission should have been cancelled.
    expect(result.current.pendingSubmissionCount)
      .toBe(MAX_CONCURRENT_SUBMISSIONS - 1)

    expect(
      await operations[MAX_CONCURRENT_SUBMISSIONS]
    ).toBeNull()

    // Older responses arrive after successful completion.
    await act(async () => {
      for (const request of requests.slice(1)) {
        request.resolve(createSubmission(9, 'incorrect'))
      }

      await Promise.all(operations)
    })

    expect(result.current.isFinished).toBe(true)

    expect(result.current.acceptedAnswers)
      .toHaveLength(10)

    expect(result.current.pendingSubmissionCount).toBe(0)

    expect(submitAnswerMock)
      .toHaveBeenCalledTimes(MAX_CONCURRENT_SUBMISSIONS)
  })

  it('prevents gameplay until the scheduled starting time', async () => {
    vi.mocked(performance.now)
      .mockReturnValue(STARTED_AT - 1000)

    const { result } = renderSession()

    act(() => {
      expect(
        result.current.submitAnswer('Piano')
      ).toBeNull()
    })

    await act(async () => {
      expect(
        await result.current.giveUp()
      ).toBeNull()
    })

    expect(submitAnswerMock).not.toHaveBeenCalled()
    expect(giveUpMock).not.toHaveBeenCalled()

    // The scheduled starting time has been reached.
    vi.mocked(performance.now)
      .mockReturnValue(STARTED_AT)

    submitAnswerMock.mockResolvedValue(
      createSubmission(1)
    )

    await act(async () => {
      await requireSubmission(
        result.current.submitAnswer('Piano')
      )
    })

    expect(submitAnswerMock).toHaveBeenCalledOnce()

    expect(result.current.acceptedAnswers)
      .toHaveLength(1)
  })
})

describe('useGameSession error handling and recovery', () => {
  it.each([401, 410])(
    'marks the session unavailable after HTTP %i',
    async status => {
      submitAnswerMock.mockRejectedValue(
        new ApiError(status, 'Session unavailable')
      )

      const { result } = renderSession()

      await act(async () => {
        expect(
          await result.current.submitAnswer('Piano')
        ).toBeNull()
      })

      expect(result.current.isUnavailable).toBe(true)
      expect(result.current.requiresRecovery).toBe(false)
      expect(result.current.isBusy).toBe(false)
      expect(result.current.recoveryNotice).toBeNull()

      expect(result.current.errorMessage).toBe(
        'This game session is no longer available. ' +
        'Return to the home screen to continue.'
      )

      expect(getSessionMock)
        .not.toHaveBeenCalled()

      expect(recordProgressMock)
        .not.toHaveBeenCalled()

      await act(async () => {
        await result.current.submitAnswer('Guitar')
        await result.current.giveUp()
        await result.current.recoverSession()
      })

      expect(submitAnswerMock)
        .toHaveBeenCalledOnce()

      expect(giveUpMock)
        .not.toHaveBeenCalled()

      expect(getSessionMock)
        .not.toHaveBeenCalled()
    }
  )

  it('marks an explicitly expired session as unavailable', async () => {
    const response = createSubmission(3, 'closed', {
      sessionStatus: 'expired'
    })

    submitAnswerMock.mockResolvedValue(response)

    const { result } = renderSession(
      createSessionResponse(3)
    )

    await act(async () => {
      await result.current.submitAnswer('Piano')
    })

    expect(result.current.isUnavailable).toBe(true)
    expect(result.current.isBusy).toBe(false)
    expect(result.current.requiresRecovery).toBe(false)

    expect(recordProgressMock)
      .not.toHaveBeenCalled()
  })

  it('handles rejected requests without requiring synchronization', async () => {
    submitAnswerMock
      .mockRejectedValueOnce(
        new ApiError(400, 'Bad request')
      )
      .mockResolvedValueOnce(
        createSubmission(1)
      )

    const { result } = renderSession()

    await act(async () => {
      expect(
        await result.current.submitAnswer('Piano')
      ).toBeNull()
    })

    expect(result.current.errorMessage).toContain(
      'The request was rejected. Please try again.'
    )

    expect(result.current.errorMessage).toContain(
      '"Piano"'
    )

    expect(result.current.requiresRecovery).toBe(false)
    expect(result.current.isUnavailable).toBe(false)
    expect(result.current.isBusy).toBe(false)

    expect(getSessionMock)
      .not.toHaveBeenCalled()

    expect(recordProgressMock)
      .not.toHaveBeenCalled()

    await act(async () => {
      await result.current.submitAnswer('Piano')
    })

    expect(result.current.errorMessage).toBeNull()

    expect(result.current.acceptedAnswers)
      .toHaveLength(1)
  })

  it('automatically recovers progress after a failed submission', async () => {
    const initialProgress = createSessionResponse(3)

    const recoveredProgress = createSessionResponse(4)

    const request =
      createDeferredPromise<GameSessionResponse>()

    submitAnswerMock.mockRejectedValue(
      new TypeError('Failed to fetch')
    )

    getSessionMock.mockReturnValue(request.promise)

    const {
      result,
      historySession
    } = renderSession(initialProgress)

    let operation!: Promise<SubmitAnswerResponse | null>

    await act(async () => {
      operation = requireSubmission(
        result.current.submitAnswer('Piano'),
      )
    })

    expect(result.current.pendingAction)
      .toBe('recover')

    expect(result.current.isBusy).toBe(true)

    expect(getSessionMock).toHaveBeenCalledWith(
      SESSION_KEY,
      expect.any(AbortSignal)
    )

    expect(result.current.acceptedAnswers)
      .toHaveLength(3)

    await act(async () => {
      request.resolve(recoveredProgress)

      expect(await operation).toBeNull()
    })

    expect(result.current.acceptedAnswers)
      .toEqual(recoveredProgress.acceptedAnswers)

    expect(result.current.displayStartedAt)
      .toBe(88_000)

    expect(result.current.isBusy).toBe(false)
    expect(result.current.pendingAction).toBeNull()
    expect(result.current.requiresRecovery).toBe(false)
    expect(result.current.errorMessage).toBeNull()

    expect(result.current.recoveryNotice).toBe(
      'Game progress refreshed. ' +
      'Unconfirmed: "Piano". Retry if needed.'
    )

    expect(recordProgressMock).toHaveBeenCalledWith(
      historySession,
      recoveredProgress
    )

    // The original submission is not automatically repeated.
    expect(submitAnswerMock)
      .toHaveBeenCalledOnce()
  })

  it('recovers a completed game when the final submission response is lost', async () => {
    const initialProgress = createSessionResponse(9)
    const completed = createSessionResponse(10)

    submitAnswerMock.mockRejectedValue(
      new TypeError('Connection interrupted')
    )

    getSessionMock.mockResolvedValue(completed)

    const { result } = renderSession(initialProgress)

    await act(async () => {
      await result.current.submitAnswer('Final answer')
    })

    expect(result.current.isFinished).toBe(true)
    expect(result.current.requiresRecovery).toBe(false)
    expect(result.current.isBusy).toBe(false)
    expect(result.current.errorMessage).toBeNull()
    expect(result.current.recoveryNotice).toBeNull()

    expect(result.current.acceptedAnswers)
      .toHaveLength(10)

    expect(result.current.gameResult).toMatchObject({
      status: 'completed',
      elapsedTimeMs: 30_000,
      normalCompletionTimeMs: 30_000,
      hardCompletionTimeMs: null
    })
  })

  it('blocks gameplay after failed recovery until synchronization succeeds', async () => {
    const initialProgress = createSessionResponse(3)

    submitAnswerMock.mockRejectedValue(
      new TypeError('Failed to fetch')
    )

    getSessionMock.mockRejectedValue(
      new TypeError('Still disconnected')
    )

    const { result } = renderSession(initialProgress)

    await act(async () => {
      await result.current.submitAnswer('Piano')
    })

    expect(result.current.requiresRecovery).toBe(true)
    expect(result.current.isUnavailable).toBe(false)
    expect(result.current.isBusy).toBe(false)

    expect(result.current.errorMessage).toBe(
      'Unable to synchronize your game. ' +
      'Check your connection and try again.'
    )

    expect(result.current.acceptedAnswers)
      .toHaveLength(3)

    expect(recordProgressMock)
      .not.toHaveBeenCalled()

    await act(async () => {
      expect(
        await result.current.submitAnswer('Guitar')
      ).toBeNull()

      expect(
        await result.current.giveUp()
      ).toBeNull()
    })

    expect(submitAnswerMock)
      .toHaveBeenCalledOnce()

    expect(giveUpMock)
      .not.toHaveBeenCalled()

    const recovered = createSessionResponse(4)

    const request =
      createDeferredPromise<GameSessionResponse>()

    getSessionMock.mockReturnValue(request.promise)

    let operation!: Promise<void>

    act(() => {
      operation = result.current.recoverSession()
    })

    expect(result.current.isBusy).toBe(true)

    expect(result.current.pendingAction)
      .toBe('recover')

    expect(result.current.errorMessage).toBeNull()

    await act(async () => {
      request.resolve(recovered)
      await operation
    })

    expect(getSessionMock)
      .toHaveBeenCalledTimes(2)

    expect(result.current.requiresRecovery).toBe(false)
    expect(result.current.isBusy).toBe(false)
    expect(result.current.errorMessage).toBeNull()

    expect(result.current.acceptedAnswers)
      .toHaveLength(4)

    expect(result.current.recoveryNotice)
      .not.toBeNull()

    submitAnswerMock.mockResolvedValue(
      createSubmission(5)
    )

    await act(async () => {
      await result.current.submitAnswer('Guitar')
    })

    expect(result.current.acceptedAnswers)
      .toHaveLength(5)

    expect(result.current.recoveryNotice).toBeNull()

    expect(submitAnswerMock)
      .toHaveBeenCalledTimes(2)
  })

  it('marks the session unavailable when recovery reports expiration', async () => {
    submitAnswerMock.mockRejectedValue(
      new TypeError('Failed to fetch')
    )

    getSessionMock.mockRejectedValue(
      new ApiError(410, 'Session expired')
    )

    const { result } = renderSession()

    await act(async () => {
      await result.current.submitAnswer('Piano')
    })

    expect(result.current.isUnavailable).toBe(true)
    expect(result.current.requiresRecovery).toBe(false)
    expect(result.current.isBusy).toBe(false)
    expect(result.current.recoveryNotice).toBeNull()

    expect(result.current.errorMessage).toBe(
      'This game session is no longer available. ' +
      'Return to the home screen to continue.'
    )

    expect(recordProgressMock)
      .not.toHaveBeenCalled()
  })

  it('ignores manual recovery requests when synchronization is unnecessary', async () => {
    const { result } = renderSession()

    await act(async () => {
      await result.current.recoverSession()
    })

    expect(getSessionMock)
      .not.toHaveBeenCalled()

    expect(result.current.isBusy).toBe(false)
    expect(result.current.requiresRecovery).toBe(false)
    expect(result.current.errorMessage).toBeNull()
  })

  it('waits for outstanding submissions before recovering progress', async () => {
    const firstRequest =
      createDeferredPromise<SubmitAnswerResponse>()

    const secondRequest =
      createDeferredPromise<SubmitAnswerResponse>()

    const recovery =
      createDeferredPromise<GameSessionResponse>()

    submitAnswerMock
      .mockReturnValueOnce(firstRequest.promise)
      .mockReturnValueOnce(secondRequest.promise)

    getSessionMock.mockReturnValue(recovery.promise)

    const { result } = renderSession()

    let firstOperation!: Promise<SubmitAnswerResponse | null>
    let secondOperation!: Promise<SubmitAnswerResponse | null>

    act(() => {
      firstOperation = requireSubmission(
        result.current.submitAnswer('Piano')
      )

      secondOperation = requireSubmission(
        result.current.submitAnswer('Guitar')
      )
    })

    // The first response is lost.
    await act(async () => {
      firstRequest.reject(
        new TypeError('Failed to fetch')
      )
    })

    expect(result.current.requiresRecovery).toBe(true)

    // Recovery must wait for the other request.
    expect(getSessionMock).not.toHaveBeenCalled()

    await act(async () => {
      secondRequest.resolve(createSubmission(2))
      await secondOperation
    })

    expect(getSessionMock).toHaveBeenCalledOnce()

    expect(result.current.pendingAction)
      .toBe('recover')

    await act(async () => {
      recovery.resolve(createSessionResponse(2))

      expect(await firstOperation).toBeNull()
    })

    expect(result.current.acceptedAnswers)
      .toHaveLength(2)

    expect(result.current.requiresRecovery).toBe(false)
    expect(result.current.isBusy).toBe(false)
    expect(result.current.pendingSubmissionCount).toBe(0)
  })
})

describe('useGameSession expiration', () => {
  it('preserves a successful completion received after expiration', async () => {
    const deferred =
      createDeferredPromise<SubmitAnswerResponse>()

    submitAnswerMock.mockReturnValue(
      deferred.promise
    )

    const { result } = renderSession(
      createSessionResponse(9)
    )

    let submission:
      Promise<SubmitAnswerResponse | null>

    act(() => {
      submission = requireSubmission(
        result.current.submitAnswer('Answer 10')
      )
    })

    expect(result.current.isBusy).toBe(true)

    act(() => {
      vi.setSystemTime(
        new Date('2026-12-10T12:00:01Z')
      )

      window.dispatchEvent(new Event('focus'))
    })

    // The request is still pending.
    expect(result.current.isUnavailable)
      .toBe(false)

    await act(async () => {
      deferred.resolve(createSubmission(10))
      await submission
    })

    expect(result.current.isFinished).toBe(true)
    expect(result.current.isUnavailable).toBe(false)
    expect(result.current.isBusy).toBe(false)

    expect(result.current.gameResult?.status)
      .toBe('completed')

    expect(result.current.acceptedAnswers)
      .toHaveLength(10)
  })
})

describe('useGameSession timer synchronization', () => {
  it('preserves a consistent timer estimate during a slow submission', async () => {
    const deferred =
      createDeferredPromise<SubmitAnswerResponse>()

    submitAnswerMock.mockReturnValue(
      deferred.promise
    )

    vi.mocked(performance.now)
      .mockReturnValue(20_000)

    const { result } = renderSession()

    expect(result.current.displayStartedAt)
      .toBe(10_000)

    let submission!:
      Promise<SubmitAnswerResponse | null>

    act(() => {
      submission = requireSubmission(
        result.current.submitAnswer('Answer 10')
      )
    })

    expect(result.current.isBusy).toBe(true)

    // Simulate a two-second network round trip.
    vi.mocked(performance.now)
      .mockReturnValue(22_000)

    await act(async () => {
      deferred.resolve(
        createSubmission(1, 'correct', {
          elapsedTimeMs: 11_000
        })
      )

      await submission
    })

    expect(result.current.acceptedAnswers)
      .toHaveLength(1)

    expect(result.current.isBusy).toBe(false)

    // The previous estimate is still consistent
    // with the server's timing measurement.
    expect(result.current.displayStartedAt)
      .toBe(10_000)
  })
})

describe('useGameSession rate limiting', () => {
  it('handles a rate-limited submission without recovering the session', async () => {
    submitAnswerMock.mockRejectedValueOnce(
      new ApiError(429, 'Too many requests')
    )

    const { result } = renderSession()

    await act(async () => {
      expect(
        await result.current.submitAnswer('Piano')
      ).toBeNull()
    })

    expect(result.current.errorMessage).toContain(
      'Too many requests. Please wait a moment and try again.'
    )

    expect(result.current.errorMessage).toContain(
      '"Piano"'
    )

    expect(result.current.isBusy).toBe(false)
    expect(result.current.isUnavailable).toBe(false)
    expect(result.current.requiresRecovery).toBe(false)

    expect(result.current.acceptedAnswers)
      .toHaveLength(0)

    expect(getSessionMock)
      .not.toHaveBeenCalled()

    expect(recordProgressMock)
      .not.toHaveBeenCalled()

    // The player can retry after the limit resets.
    submitAnswerMock.mockResolvedValueOnce(
      createSubmission(1)
    )

    await act(async () => {
      await result.current.submitAnswer('Piano')
    })

    expect(result.current.acceptedAnswers)
      .toHaveLength(1)

    expect(result.current.errorMessage)
      .toBeNull()
  })
})