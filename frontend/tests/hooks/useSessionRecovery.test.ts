import {
  act,
  renderHook,
  waitFor
} from '@testing-library/react'
import {
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest'
import { useSessionRecovery } from '../../src/hooks/useSessionRecovery'
import { getCurrentSession } from '../../src/api/nameTendleApi'
import { ApiError } from '../../src/api/ApiError'
import { recordGameProgress } from '../../src/storage/gameHistoryStorage'
import type { GameSessionResponse } from '../../src/types/api'
import { createSessionResponse } from '../fixtures/sessionFixtures'
import { createDeferredPromise } from '../fixtures/deferredPromise'

vi.mock('../../src/api/nameTendleApi', () => ({
  getCurrentSession: vi.fn()
}))

vi.mock('../../src/storage/gameHistoryStorage', () => ({
  recordGameProgress: vi.fn()
}))

const getSessionMock = vi.mocked(getCurrentSession)
const recordProgressMock = vi.mocked(recordGameProgress)

beforeEach(() => {
  getSessionMock.mockReset()

  recordProgressMock.mockReset()
  recordProgressMock.mockResolvedValue(true)
})

describe('useSessionRecovery', () => {
  it.each([
    [3, 'active'],
    [10, 'completed']
  ] as const)(
    'recovers a session with %i answers and status %s',
    async (count, status) => {
      vi.spyOn(performance, 'now')
        .mockReturnValue(100_000)

      const session = createSessionResponse(count)

      getSessionMock.mockResolvedValue(session)

      const { result } = renderHook(() =>
        useSessionRecovery()
      )

      expect(result.current.state.status)
        .toBe('loading')

      await waitFor(() => {
        expect(result.current.state).toEqual({
          status: 'ready',
          session,
          displayStartedAt:
            100_000 - session.elapsedTimeMs
        })
      })

      expect(session.sessionStatus).toBe(status)

      expect(getSessionMock).toHaveBeenCalledWith(
        undefined,
        expect.any(AbortSignal)
      )

      expect(recordProgressMock)
        .toHaveBeenCalledOnce()

      expect(recordProgressMock)
        .toHaveBeenCalledWith(session, session)
    }
  )

  it('ignores expired session responses', async () => {
    const session = createSessionResponse(3, {
      sessionStatus: 'expired'
    })

    getSessionMock.mockResolvedValue(session)

    const { result } = renderHook(() =>
      useSessionRecovery()
    )

    await waitFor(() => {
      expect(result.current.state).toEqual({
        status: 'none'
      })
    })

    expect(recordProgressMock)
      .not.toHaveBeenCalled()
  })

  it.each([401, 410])(
    'treats HTTP %i as an unavailable session',
    async status => {
      getSessionMock.mockRejectedValue(
        new ApiError(status, 'Session unavailable')
      )

      const { result } = renderHook(() =>
        useSessionRecovery()
      )

      await waitFor(() => {
        expect(result.current.state).toEqual({
          status: 'none'
        })
      })

      expect(recordProgressMock)
        .not.toHaveBeenCalled()
    }
  )

  it('distinguishes network failures from missing sessions', async () => {
    getSessionMock.mockRejectedValue(
      new TypeError('Failed to fetch')
    )

    const { result } = renderHook(() =>
      useSessionRecovery()
    )

    await waitFor(() => {
      expect(result.current.state).toEqual({
        status: 'error',
        message:
          'Unable to check your existing game. ' +
          'Please try again.'
      })
    })

    expect(recordProgressMock)
      .not.toHaveBeenCalled()
  })

  it('recovers an existing session after retrying', async () => {
    const session = createSessionResponse(5)

    const request =
      createDeferredPromise<GameSessionResponse>()

    getSessionMock
      .mockRejectedValueOnce(
        new Error('Network error')
      )
      .mockReturnValueOnce(request.promise)

    const { result } = renderHook(() =>
      useSessionRecovery()
    )

    await waitFor(() => {
      expect(result.current.state.status)
        .toBe('error')
    })

    act(() => {
      result.current.reload()
    })

    expect(result.current.state).toEqual({
      status: 'loading'
    })

    await act(async () => {
      request.resolve(session)
    })

    expect(result.current.state).toMatchObject({
      status: 'ready',
      session
    })

    expect(getSessionMock).toHaveBeenCalledTimes(2)

    expect(recordProgressMock)
      .toHaveBeenCalledWith(session, session)
  })

  it('aborts recovery and does not save progress after unmounting', async () => {
    const request =
      createDeferredPromise<GameSessionResponse>()

    getSessionMock.mockReturnValue(request.promise)

    const { unmount } = renderHook(() =>
      useSessionRecovery()
    )

    const signal =
      getSessionMock.mock.calls[0][1]

    unmount()

    expect(signal?.aborted).toBe(true)

    await act(async () => {
      request.resolve(createSessionResponse())
    })

    expect(recordProgressMock)
      .not.toHaveBeenCalled()
  })

  it('recovers a session before its scheduled starting time', async () => {
    vi.spyOn(performance, 'now')
      .mockReturnValue(100_000)

    const session = createSessionResponse(0, {
      startedAt: '2026-12-09T12:00:03Z',
      timing: {
        requestReceivedAt: '2026-12-09T12:00:01Z',
        responseCreatedAt: '2026-12-09T12:00:01Z'
      }
    })

    getSessionMock.mockResolvedValue(session)

    const { result } = renderHook(() =>
      useSessionRecovery()
    )

    await waitFor(() => {
      expect(result.current.state).toEqual({
        status: 'ready',
        session,
        displayStartedAt: 102_000
      })
    })
  })
})