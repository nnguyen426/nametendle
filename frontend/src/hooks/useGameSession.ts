import { useRef, useState } from 'react'
import type { AcceptedAnswer } from '../types/answer'
import type { GameResult } from '../types/game'
import type { SessionProgressResponse } from '../types/api'
import type { HistorySession } from '../types/history'
import { recordGameProgress } from '../storage/gameHistoryStorage'
import { estimateDisplayStartedAt } from '../utils/estimateDisplayStartedAt'
import {
  submitAnswer as submitAnswerRequest,
  giveUp as giveUpRequest,
  getCurrentSession
} from '../api/nameTendleApi'
import { ApiError } from '../api/ApiError'
import { REQUEST_TIMEOUT_MS } from '../api/apiConfig'
import {
  hasSessionExpired,
  useSessionExpiration
} from './useSessionExpiration'

interface UseGameSessionOptions {
  sessionKey: string
  challengeNumber: number
  startedAt: number
  expiresAt: string
  initialProgress: SessionProgressResponse | null
  historySession: HistorySession
}

interface GameSessionState {
  acceptedAnswers: readonly AcceptedAnswer[]
  gameResult: GameResult | null
  displayStartedAt: number
}

type PendingAction =
  | 'submit'
  | 'give-up'
  | 'recover'
  | null

type MutationAction = 'submit' | 'give-up'

function createSessionState(
  challengeNumber: number,
  displayStartedAt: number,
  progress: SessionProgressResponse | null
): GameSessionState {
  if (progress === null) {
    return {
      acceptedAnswers: [],
      gameResult: null,
      displayStartedAt
    }
  }

  const status = progress.sessionStatus

  const gameResult: GameResult | null =
    status === 'completed' || status === 'gave-up'
      ? {
          challengeNumber,
          targetCount: progress.targetCount,
          status,
          acceptedAnswers: progress.acceptedAnswers,
          elapsedTimeMs: progress.elapsedTimeMs,
          normalCompletionTimeMs:
            progress.normalCompletionTimeMs,
          hardCompletionTimeMs:
            progress.hardCompletionTimeMs
        }
      : null

  return {
    acceptedAnswers: progress.acceptedAnswers,
    gameResult,
    displayStartedAt
  }
}

export function useGameSession({
  sessionKey,
  challengeNumber,
  startedAt,
  expiresAt,
  initialProgress,
  historySession
}: UseGameSessionOptions) {
  const [session, setSession] =
    useState<GameSessionState>(() =>
      createSessionState(
        challengeNumber,
        startedAt,
        initialProgress
      )
    )

  const [pendingAction, setPendingAction] =
    useState<PendingAction>(null)

  const [errorMessage, setErrorMessage] =
    useState<string | null>(null)

  const [recoveryNotice, setRecoveryNotice] =
    useState<string | null>(null)

  const [requiresRecovery, setRequiresRecovery] =
    useState(false)

  const [serverUnavailable, setServerUnavailable] =
    useState(false)

  const requestInProgressRef = useRef(false)

  const {
    acceptedAnswers,
    gameResult,
    displayStartedAt
  } = session

  const isFinished = gameResult !== null
  const isBusy = pendingAction !== null

  const hasExpired = useSessionExpiration(
    expiresAt,
    !isFinished && !serverUnavailable
  )

  const isLocallyExpired =
    hasExpired && !isFinished && !isBusy

  const isUnavailable =
    serverUnavailable || isLocallyExpired

  function markUnavailable() {
    setServerUnavailable(true)
    setRequiresRecovery(false)
    setRecoveryNotice(null)

    setErrorMessage(
      'This game session is no longer available. ' +
      'Return to the home screen to continue.'
    )
  }

  function handleUnavailableError(error: unknown): boolean {
    if (
      error instanceof ApiError &&
      (error.status === 401 || error.status === 410)
    ) {
      markUnavailable()
      return true
    }

    return false
  }

  function applyProgress(
    progress: SessionProgressResponse,
    requestStartedAt: number
  ) {
    const responseReceivedAt = performance.now()

    if (progress.sessionStatus === 'expired') {
      markUnavailable()
    } else {
      void recordGameProgress(
        historySession,
        progress
      )
    }

    setSession(previous =>
      createSessionState(
        challengeNumber,
        estimateDisplayStartedAt(
          progress.elapsedTimeMs,
          requestStartedAt,
          responseReceivedAt,
          previous.displayStartedAt
        ),
        progress
      )
    )
  }

  async function recoverProgress() {
    setPendingAction('recover')

    try {
      const requestStartedAt = performance.now()

      const response = await getCurrentSession(
        sessionKey,
        AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      )

      applyProgress(response, requestStartedAt)

      setRequiresRecovery(false)

      if (response.sessionStatus === 'active') {
        setRecoveryNotice(
          'Game progress refreshed. ' +
          'You can retry your last action if needed.'
        )
      }
    } catch (error) {
      if (!handleUnavailableError(error)) {
        setRequiresRecovery(true)

        setErrorMessage(
          'Unable to synchronize your game. ' +
          'Check your connection and try again.'
        )
      }
    }
  }

  async function executeOperation<
    T extends SessionProgressResponse
  >(
    action: MutationAction,
    operation: (signal: AbortSignal) => Promise<T>
  ): Promise<T | null> {
    if (
      isFinished ||
      isUnavailable ||
      hasSessionExpired(expiresAt) ||
      requiresRecovery ||
      requestInProgressRef.current
    ) {
      return null
    }

    requestInProgressRef.current = true

    setPendingAction(action)
    setErrorMessage(null)
    setRecoveryNotice(null)

    try {
      const requestStartedAt = performance.now()

      const response = await operation(
        AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      )

      applyProgress(response, requestStartedAt)

      return response
    } catch (error) {
      if (handleUnavailableError(error)) {
        return null
      }

      if (error instanceof ApiError && error.status === 400) {
        setErrorMessage(
          'The request was rejected. Please try again.'
        )

        return null
      }

      if (error instanceof ApiError && error.status === 400) {
        setErrorMessage(
          'The request was rejected. Please try again.'
        )

        return null
      }

      if (error instanceof ApiError && error.status === 429) {
        setErrorMessage(
          'Too many requests. Please wait a moment and try again.'
        )

        return null
      }

      await recoverProgress()

      return null
    } finally {
      requestInProgressRef.current = false
      setPendingAction(null)
    }
  }

  async function recoverSession() {
    if (
      isFinished ||
      isUnavailable ||
      hasSessionExpired(expiresAt) ||
      !requiresRecovery ||
      requestInProgressRef.current
    ) {
      return
    }

    requestInProgressRef.current = true

    setErrorMessage(null)
    setRecoveryNotice(null)

    try {
      await recoverProgress()
    } finally {
      requestInProgressRef.current = false
      setPendingAction(null)
    }
  }

  async function submitAnswer(input: string) {
    if (!input.trim()) {
      return null
    }

    return executeOperation(
      'submit',
      signal => submitAnswerRequest(
        sessionKey,
        { answer: input },
        signal
      )
    )
  }

  function giveUp() {
    return executeOperation(
      'give-up',
      signal => giveUpRequest(sessionKey, signal)
    )
  }

  return {
    acceptedAnswers,
    gameResult,
    displayStartedAt,
    isFinished,
    isUnavailable,
    isBusy,
    pendingAction,
    requiresRecovery:
      !isUnavailable && requiresRecovery,
    errorMessage: isLocallyExpired && !serverUnavailable
      ? 'This game session has expired.'
      : errorMessage,
    recoveryNotice:
      isUnavailable ? null : recoveryNotice,
    submitAnswer,
    giveUp,
    recoverSession
  }
}