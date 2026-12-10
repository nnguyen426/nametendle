import { useEffect, useState } from 'react'
import { getStatistics } from '../api/nameTendleApi'
import { ApiError } from '../api/ApiError'
import { REQUEST_TIMEOUT_MS } from '../api/apiConfig'
import type { SessionStatisticsResponse } from '../types/api'

export type GameStatisticsState =
  | { status: 'loading' }
  | {
      status: 'ready'
      statistics: SessionStatisticsResponse
    }
  | {
      status: 'error'
      message: string
      canRetry: boolean
    }

export function useGameStatistics(
  sessionKey: string,
  isFinished: boolean
) {
  const [state, setState] =
    useState<GameStatisticsState>({
      status: 'loading'
    })

  const [requestVersion, setRequestVersion] =
    useState(0)

  useEffect(() => {
    if (!isFinished) {
      return
    }

    const controller = new AbortController()

    async function loadStatistics() {
      try {
        const signal = AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(REQUEST_TIMEOUT_MS)
        ])

        const statistics = await getStatistics(
          sessionKey,
          signal
        )

        if (controller.signal.aborted) {
          return
        }

        setState({
          status: 'ready',
          statistics
        })
      } catch (error) {
        if (controller.signal.aborted) {
          return
        }

        const isUnavailable =
          error instanceof ApiError &&
          (error.status === 401 || error.status === 410)

        setState({
          status: 'error',
          message: isUnavailable
            ? 'Statistics are no longer available for this session.'
            : 'Unable to load statistics. Please try again.',
          canRetry: !isUnavailable
        })
      }
    }

    void loadStatistics()

    return () => controller.abort()
  }, [sessionKey, isFinished, requestVersion])

  function retry() {
    if (
      !isFinished ||
      state.status !== 'error' ||
      !state.canRetry
    ) {
      return
    }

    setState({ status: 'loading' })
    setRequestVersion(previous => previous + 1)
  }

  return {
    state,
    retry
  }
}