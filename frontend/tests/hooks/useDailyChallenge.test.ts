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
import { useDailyChallenge } from '../../src/hooks/useDailyChallenge'
import { getTodayChallenge } from '../../src/api/nameTendleApi'
import { ApiError } from '../../src/api/ApiError'
import type { ChallengeMetadataResponse } from '../../src/types/api'
import { createDeferredPromise } from '../fixtures/deferredPromise'

vi.mock('../../src/api/nameTendleApi', () => ({
  getTodayChallenge: vi.fn()
}))

const getChallengeMock = vi.mocked(getTodayChallenge)

const CHALLENGE: ChallengeMetadataResponse = {
  number: 42,
  scheduledDate: '2026-12-09'
}

beforeEach(() => {
  getChallengeMock.mockReset()
})

describe('useDailyChallenge', () => {
  it('transitions from loading to ready after retrieving a challenge', async () => {
    const request =
      createDeferredPromise<ChallengeMetadataResponse>()

    getChallengeMock.mockReturnValue(request.promise)

    const { result } = renderHook(() =>
      useDailyChallenge()
    )

    expect(result.current.state).toEqual({
      status: 'loading'
    })

    expect(getChallengeMock).toHaveBeenCalledOnce()

    expect(getChallengeMock).toHaveBeenCalledWith(
      expect.any(AbortSignal)
    )

    await act(async () => {
      request.resolve(CHALLENGE)
    })

    expect(result.current.state).toEqual({
      status: 'ready',
      challenge: CHALLENGE
    })
  })

  it('handles unavailable daily challenges', async () => {
    getChallengeMock.mockRejectedValue(
      new ApiError(404, 'Not found')
    )

    const { result } = renderHook(() =>
      useDailyChallenge()
    )

    await waitFor(() => {
      expect(result.current.state).toEqual({
        status: 'error',
        message: 'No daily challenge is currently available.'
      })
    })
  })

  it('handles network failures', async () => {
    getChallengeMock.mockRejectedValue(
      new TypeError('Failed to fetch')
    )

    const { result } = renderHook(() =>
      useDailyChallenge()
    )

    await waitFor(() => {
      expect(result.current.state).toEqual({
        status: 'error',
        message:
          'Unable to load today\'s challenge. Please try again.'
      })
    })
  })

  it('reloads successfully after a failed request', async () => {
    const retryRequest =
      createDeferredPromise<ChallengeMetadataResponse>()

    getChallengeMock
      .mockRejectedValueOnce(
        new Error('Network error')
      )
      .mockReturnValueOnce(retryRequest.promise)

    const { result } = renderHook(() =>
      useDailyChallenge()
    )

    await waitFor(() => {
      expect(result.current.state.status).toBe('error')
    })

    act(() => {
      result.current.reload()
    })

    expect(result.current.state).toEqual({
      status: 'loading'
    })

    expect(getChallengeMock).toHaveBeenCalledTimes(2)

    await act(async () => {
      retryRequest.resolve(CHALLENGE)
    })

    expect(result.current.state).toEqual({
      status: 'ready',
      challenge: CHALLENGE
    })
  })

  it('ignores outdated responses after reloading', async () => {
    const firstRequest =
      createDeferredPromise<ChallengeMetadataResponse>()

    const secondRequest =
      createDeferredPromise<ChallengeMetadataResponse>()

    getChallengeMock
      .mockReturnValueOnce(firstRequest.promise)
      .mockReturnValueOnce(secondRequest.promise)

    const { result } = renderHook(() =>
      useDailyChallenge()
    )

    const firstSignal =
      getChallengeMock.mock.calls[0][0]

    act(() => {
      result.current.reload()
    })

    expect(firstSignal?.aborted).toBe(true)

    const nextChallenge: ChallengeMetadataResponse = {
      number: 43,
      scheduledDate: '2026-12-10'
    }

    await act(async () => {
      secondRequest.resolve(nextChallenge)
    })

    expect(result.current.state).toEqual({
      status: 'ready',
      challenge: nextChallenge
    })

    await act(async () => {
      firstRequest.resolve(CHALLENGE)
    })

    expect(result.current.state).toEqual({
      status: 'ready',
      challenge: nextChallenge
    })
  })

  it('aborts an outstanding request when unmounted', async () => {
    const request =
      createDeferredPromise<ChallengeMetadataResponse>()

    getChallengeMock.mockReturnValue(request.promise)

    const { unmount } = renderHook(() =>
      useDailyChallenge()
    )

    const signal =
      getChallengeMock.mock.calls[0][0]

    expect(signal?.aborted).toBe(false)

    unmount()

    expect(signal?.aborted).toBe(true)

    await act(async () => {
      request.resolve(CHALLENGE)
    })
  })
})