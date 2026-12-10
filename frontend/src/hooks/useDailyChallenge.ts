import { useCallback, useEffect, useState } from 'react'
import { getTodayChallenge } from '../api/nameTendleApi'
import { ApiError } from '../api/ApiError'
import { REQUEST_TIMEOUT_MS } from '../api/apiConfig'
import type { ChallengeMetadataResponse } from '../types/api'

type DailyChallengeState =
  | { status: 'loading' }
  | {
      status: 'ready'
      challenge: ChallengeMetadataResponse
    }
  | {
      status: 'error'
      message: string
    }

export function useDailyChallenge() {
  const [state, setState] = useState<DailyChallengeState>({
    status: 'loading'
  })

  const [requestVersion, setRequestVersion] = useState(0)

  useEffect(() => {
    const controller = new AbortController()

    async function loadChallenge() {
      try {
        const signal = AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(REQUEST_TIMEOUT_MS)
        ])

        const challenge = await getTodayChallenge(signal)

        if (controller.signal.aborted) {
          return
        }

        setState({
          status: 'ready',
          challenge
        })
      } catch (error) {
        if (controller.signal.aborted) {
          return
        }

        const message =
          error instanceof ApiError && error.status === 404
            ? 'No daily challenge is currently available.'
            : 'Unable to load today\'s challenge. Please try again.'

        setState({
          status: 'error',
          message
        })
      }
    }

    void loadChallenge()

    return () => controller.abort()
  }, [requestVersion])

  const reload = useCallback(() => {
    setState({ status: 'loading' })
    setRequestVersion(previous => previous + 1)
  }, [])

  return {
    state,
    reload
  }
}