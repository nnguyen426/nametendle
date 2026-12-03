import { useRef, useState } from 'react'
import type { Answer } from '../types/answer'
import type { GameResult } from '../types/game'
import type { SessionProgressResponse } from '../types/api'
import {
  submitAnswer as submitAnswerRequest,
  giveUp as giveUpRequest,
  getCurrentSession
} from '../api/nameTendleApi'
import { ApiError } from '../api/ApiError'

interface UseGameSessionOptions {
  sessionId: string
  challengeNumber: number
  startedAt: number
}

interface GameSessionState {
  acceptedAnswers: readonly Answer[]
  gameResult: GameResult | null
  displayStartedAt: number
}

type PendingAction =
  | 'submit'
  | 'give-up'
  | 'recover'
  | null

type MutationAction = 'submit' | 'give-up'

const REQUEST_TIMEOUT_MS = 30_000

export function useGameSession({
  sessionId,
  challengeNumber,
  startedAt
}: UseGameSessionOptions) {
  const [session, setSession] = useState<GameSessionState>({
    acceptedAnswers: [],
    gameResult: null,
    displayStartedAt: startedAt
  })

  const [pendingAction, setPendingAction] =
    useState<PendingAction>(null)

  const [errorMessage, setErrorMessage] =
    useState<string | null>(null)

  const [recoveryNotice, setRecoveryNotice] =
    useState<string | null>(null)

  const [requiresRecovery, setRequiresRecovery] =
    useState(false)

  const [isUnavailable, setIsUnavailable] =
    useState(false)

  const requestInProgressRef = useRef(false)

  const {
    acceptedAnswers,
    gameResult,
    displayStartedAt
  } = session

  const isFinished = gameResult !== null
  const isBusy = pendingAction !== null

  function markUnavailable() {
    setIsUnavailable(true)
    setRequiresRecovery(false)
    setRecoveryNotice(null)

    setErrorMessage(
      'This game session is no longer available. ' +
      'Refresh the page to return to the home screen.'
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

  function applyProgress(progress: SessionProgressResponse) {
    const nextAcceptedAnswers: Answer[] =
      progress.acceptedAnswers.map(answer => ({
        id: String(answer.id),
        name: answer.name
      }))

    const status = progress.sessionStatus

    const nextDisplayStartedAt =
      performance.now() - progress.elapsedTimeMs

    let nextGameResult: GameResult | null = null

    if (status === 'completed' || status === 'gave-up') {
      nextGameResult = {
        challengeNumber,
        targetCount: progress.targetCount,
        status,
        acceptedAnswers: nextAcceptedAnswers,
        finishedAt: startedAt + progress.elapsedTimeMs,
        elapsedTimeMs: progress.elapsedTimeMs,
        normalCompletionTimeMs:
          progress.normalCompletionTimeMs,
        hardCompletionTimeMs:
          progress.hardCompletionTimeMs
      }
    }

    if (status === 'expired') {
      markUnavailable()
    }

    setSession({
      acceptedAnswers: nextAcceptedAnswers,
      gameResult: nextGameResult,
      displayStartedAt: nextDisplayStartedAt
    })
  }

  async function recoverProgress() {
    setPendingAction('recover')

    try {
      const response = await getCurrentSession(
        sessionId,
        AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      )

      applyProgress(response)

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
      const response = await operation(
        AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      )

      applyProgress(response)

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
        sessionId,
        { answer: input },
        signal
      )
    )
  }

  function giveUp() {
    return executeOperation(
      'give-up',
      signal => giveUpRequest(sessionId, signal)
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
    requiresRecovery,
    errorMessage,
    recoveryNotice,
    submitAnswer,
    giveUp,
    recoverSession
  }
}