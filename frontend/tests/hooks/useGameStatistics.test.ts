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
import { useGameStatistics } from '../../src/hooks/useGameStatistics'
import { getStatistics } from '../../src/api/nameTendleApi'
import { ApiError } from '../../src/api/ApiError'
import type { SessionStatisticsResponse } from '../../src/types/api'
import { createStatistics } from '../fixtures/statisticsFixtures'
import { createDeferredPromise } from '../fixtures/deferredPromise'

vi.mock('../../src/api/nameTendleApi', () => ({
  getStatistics: vi.fn()
}))

const getStatisticsMock = vi.mocked(getStatistics)

const SESSION_KEY = 'test-session-key'

beforeEach(() => {
  getStatisticsMock.mockReset()
})

describe('useGameStatistics', () => {
  it('only retrieves statistics after the game finishes', async () => {
    const statistics = createStatistics()

    const request =
      createDeferredPromise<SessionStatisticsResponse>()

    getStatisticsMock.mockReturnValue(request.promise)

    const { result, rerender } = renderHook<
      ReturnType<typeof useGameStatistics>,
      { isFinished: boolean }
    >(
      ({ isFinished }) =>
        useGameStatistics(SESSION_KEY, isFinished),
      {
        initialProps: {
          isFinished: false
        }
      }
    )

    expect(getStatisticsMock)
      .not.toHaveBeenCalled()

    rerender({
      isFinished: true
    })

    expect(result.current.state).toEqual({
      status: 'loading'
    })

    expect(getStatisticsMock)
      .toHaveBeenCalledOnce()

    expect(getStatisticsMock).toHaveBeenCalledWith(
      SESSION_KEY,
      expect.any(AbortSignal)
    )

    await act(async () => {
      request.resolve(statistics)
    })

    expect(result.current.state).toEqual({
      status: 'ready',
      statistics
    })
  })

  it('allows retrying after a network failure', async () => {
    const statistics = createStatistics()

    const retryRequest =
      createDeferredPromise<SessionStatisticsResponse>()

    getStatisticsMock
      .mockRejectedValueOnce(
        new TypeError('Failed to fetch')
      )
      .mockReturnValueOnce(retryRequest.promise)

    const { result } = renderHook(() =>
      useGameStatistics(SESSION_KEY, true)
    )

    await waitFor(() => {
      expect(result.current.state).toEqual({
        status: 'error',
        message:
          'Unable to load statistics. Please try again.',
        canRetry: true
      })
    })

    act(() => {
      result.current.retry()
    })

    expect(result.current.state).toEqual({
      status: 'loading'
    })

    expect(getStatisticsMock)
      .toHaveBeenCalledTimes(2)

    await act(async () => {
      retryRequest.resolve(statistics)
    })

    expect(result.current.state).toEqual({
      status: 'ready',
      statistics
    })
  })

  it.each([401, 410])(
    'prevents retries when statistics return HTTP %i',
    async status => {
      getStatisticsMock.mockRejectedValue(
        new ApiError(status, 'Statistics unavailable')
      )

      const { result } = renderHook(() =>
        useGameStatistics(SESSION_KEY, true)
      )

      await waitFor(() => {
        expect(result.current.state).toEqual({
          status: 'error',
          message:
            'Statistics are no longer available for this session.',
          canRetry: false
        })
      })

      act(() => {
        result.current.retry()
      })

      expect(getStatisticsMock)
        .toHaveBeenCalledOnce()

      expect(result.current.state.status)
        .toBe('error')
    }
  )

  it('ignores retry requests while a game is active', () => {
    const { result } = renderHook(() =>
      useGameStatistics(SESSION_KEY, false)
    )

    act(() => {
      result.current.retry()
    })

    expect(getStatisticsMock)
      .not.toHaveBeenCalled()
  })

  it('ignores retry requests while loading or ready', async () => {
    const request =
      createDeferredPromise<SessionStatisticsResponse>()

    getStatisticsMock.mockReturnValue(request.promise)

    const { result } = renderHook(() =>
      useGameStatistics(SESSION_KEY, true)
    )

    act(() => {
      result.current.retry()
    })

    expect(getStatisticsMock)
      .toHaveBeenCalledOnce()

    await act(async () => {
      request.resolve(createStatistics())
    })

    expect(result.current.state.status)
      .toBe('ready')

    act(() => {
      result.current.retry()
    })

    expect(getStatisticsMock)
      .toHaveBeenCalledOnce()
  })

  it('aborts an outstanding statistics request when unmounted', async () => {
    const request =
      createDeferredPromise<SessionStatisticsResponse>()

    getStatisticsMock.mockReturnValue(request.promise)

    const { unmount } = renderHook(() =>
      useGameStatistics(SESSION_KEY, true)
    )

    const signal =
      getStatisticsMock.mock.calls[0][1]

    expect(signal?.aborted).toBe(false)

    unmount()

    expect(signal?.aborted).toBe(true)

    await act(async () => {
      request.resolve(createStatistics())
    })
  })

  it('ignores outdated statistics when the session changes', async () => {
    const firstRequest =
      createDeferredPromise<SessionStatisticsResponse>()

    const secondRequest =
      createDeferredPromise<SessionStatisticsResponse>()

    getStatisticsMock
      .mockReturnValueOnce(firstRequest.promise)
      .mockReturnValueOnce(secondRequest.promise)

    const { result, rerender } = renderHook(
      ({ sessionKey }) =>
        useGameStatistics(sessionKey, true),
      {
        initialProps: {
          sessionKey: 'first-session'
        }
      }
    )

    const firstSignal =
      getStatisticsMock.mock.calls[0][1]

    rerender({
      sessionKey: 'second-session'
    })

    expect(firstSignal?.aborted).toBe(true)

    expect(getStatisticsMock)
      .toHaveBeenCalledTimes(2)

    const nextStatistics = createStatistics({
      challengeNumber: 43
    })

    await act(async () => {
      secondRequest.resolve(nextStatistics)
    })

    expect(result.current.state).toEqual({
      status: 'ready',
      statistics: nextStatistics
    })

    await act(async () => {
      firstRequest.resolve(
        createStatistics({
          challengeNumber: 42
        })
      )
    })

    expect(result.current.state).toEqual({
      status: 'ready',
      statistics: nextStatistics
    })
  })
})