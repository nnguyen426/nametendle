import { useCallback, useEffect, useState } from 'react'
import { getCurrentSession } from '../api/nameTendleApi'
import { ApiError } from '../api/ApiError'
import { REQUEST_TIMEOUT_MS } from '../api/apiConfig'
import { recordGameProgress } from '../storage/gameHistoryStorage'
import type { GameSessionResponse } from '../types/api'
import {
  estimateScheduledDisplayStartedAt
} from '../utils/estimateScheduledDisplayStartedAt'

type SessionRecoveryState =
  | { status: 'loading' }
  | { status: 'none' }
  | {
      status: 'ready'
      session: GameSessionResponse
      displayStartedAt: number
    }
  | {
      status: 'error'
      message: string
    }

export function useSessionRecovery() {
  const [state, setState] =
    useState<SessionRecoveryState>({
      status: 'loading'
    })

  const [requestVersion, setRequestVersion] =
    useState(0)

  useEffect(() => {
    const controller = new AbortController()

    async function restoreSession() {
      try {
        const signal = AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(REQUEST_TIMEOUT_MS)
        ])

        const requestStartedAt = performance.now()

        const session = await getCurrentSession(
          undefined,
          signal
        )

        const responseReceivedAt = performance.now()

        if (controller.signal.aborted) {
          return
        }

        if (session.sessionStatus === 'expired') {
          setState({ status: 'none' })
          return
        }

        void recordGameProgress(session, session)

        setState({
          status: 'ready',
          session,
          displayStartedAt: estimateScheduledDisplayStartedAt(
            session,
            requestStartedAt,
            responseReceivedAt
          )
        })
      } catch (error) {
        if (controller.signal.aborted) {
          return
        }

        if (
          error instanceof ApiError &&
          (error.status === 401 || error.status === 410)
        ) {
          setState({ status: 'none' })
          return
        }

        setState({
          status: 'error',
          message:
            'Unable to check your existing game. ' +
            'Please try again.'
        })
      }
    }

    void restoreSession()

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