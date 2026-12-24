import { useEffect, useRef, useState } from 'react'
import type { AcceptedAnswer } from '../types/answer'
import type { GameResult } from '../types/game'
import type {
  SessionProgressResponse,
  SubmitAnswerResponse
} from '../types/api'
import type { HistorySession } from '../types/history'
import { recordGameProgress } from '../storage/gameHistoryStorage'
import { estimateDisplayStartedAt } from '../utils/estimateDisplayStartedAt'
import {
  createAnswerSubmissionQueue,
  MAX_PENDING_ANSWERS
} from '../utils/answerSubmissionQueue'

import type {
  QueuedSubmission
} from '../utils/answerSubmissionQueue'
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

type ControlAction = 'give-up' | 'recover' | null

function isFinalized(
  progress: SessionProgressResponse | null
): boolean {
  return (
    progress?.sessionStatus === 'completed' ||
    progress?.sessionStatus === 'gave-up'
  )
}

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

  const [queue] = useState(() =>
    createAnswerSubmissionQueue<SubmitAnswerResponse>()
  )

  const [queueCounts, setQueueCounts] = useState({
    pending: 0,
    inFlight: 0
  })

  const [controlAction, setControlAction] =
    useState<ControlAction>(null)

  const [errorMessage, setErrorMessage] =
    useState<string | null>(null)

  const [recoveryNotice, setRecoveryNotice] =
    useState<string | null>(null)

  const [requiresRecovery, setRequiresRecovery] =
    useState(false)

  const [serverUnavailable, setServerUnavailable] =
    useState(false)

  const runtimeRef = useRef({
    progress: initialProgress,
    controlAction: null as ControlAction,
    unavailable: false,
    requiresRecovery: false,
    failed: [] as QueuedSubmission[],
    unconfirmedAnswers: [] as string[],
    disposed: false
  })

  const {
    acceptedAnswers,
    gameResult,
    displayStartedAt
  } = session

  const isFinished = gameResult !== null

  const pendingAction =
    controlAction ??
    (queueCounts.inFlight > 0 ? 'submit' : null)

  const isBusy = pendingAction !== null

  const isQueueFull =
    queueCounts.pending >= MAX_PENDING_ANSWERS

  const hasExpired = useSessionExpiration(
    expiresAt,
    !isFinished && !serverUnavailable
  )

  const isLocallyExpired =
    hasExpired && !isFinished && !isBusy

  const isUnavailable =
    serverUnavailable || isLocallyExpired

  useEffect(() => {
    const runtime = runtimeRef.current

    runtime.disposed = false

    return () => {
      runtime.disposed = true

      queue.cancelWaiting()

      for (const submission of runtime.failed) {
        queue.complete(submission.id, null)
      }

      runtime.failed.length = 0
    }
  }, [queue])

  function syncQueueCounts() {
    setQueueCounts({
      pending: queue.pendingCount,
      inFlight: queue.inFlightCount
    })
  }

  function changeControlAction(action: ControlAction) {
    runtimeRef.current.controlAction = action
    setControlAction(action)
  }

  function changeRecoveryRequired(required: boolean) {
    runtimeRef.current.requiresRecovery = required
    setRequiresRecovery(required)
  }

  function canOperate(): boolean {
    const runtime = runtimeRef.current

    return (
      performance.now() >= startedAt &&
      !runtime.disposed &&
      !runtime.unavailable &&
      !isFinalized(runtime.progress) &&
      !hasSessionExpired(expiresAt) &&
      !runtime.requiresRecovery &&
      runtime.controlAction === null
    )
  }

  function markUnavailable() {
    const runtime = runtimeRef.current

    if (isFinalized(runtime.progress)) {
      return
    }

    runtime.unavailable = true

    setServerUnavailable(true)
    changeRecoveryRequired(false)
    setRecoveryNotice(null)

    queue.cancelWaiting()
    syncQueueCounts()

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
    const runtime = runtimeRef.current

    if (
      runtime.disposed ||
      isFinalized(runtime.progress)
    ) {
      return
    }

    if (progress.sessionStatus === 'expired') {
      markUnavailable()
      return
    }

    const previous = runtime.progress
    const finalized = isFinalized(progress)

    if (runtime.unavailable && !finalized) {
      return
    }

    // Never replace newer progress with an older response.
    if (
      previous !== null &&
      (
        progress.correctCount < previous.correctCount ||
        (
          !finalized &&
          progress.correctCount === previous.correctCount &&
          progress.elapsedTimeMs < previous.elapsedTimeMs
        )
      )
    ) {
      return
    }

    runtime.progress = progress

    if (finalized) {
      runtime.unavailable = false

      setServerUnavailable(false)
      changeRecoveryRequired(false)
      setErrorMessage(null)
      setRecoveryNotice(null)

      queue.cancelWaiting()
      syncQueueCounts()
    }

    const responseReceivedAt = performance.now()

    void recordGameProgress(historySession, progress)

    setSession(previousSession =>
      createSessionState(
        challengeNumber,
        estimateDisplayStartedAt(
          progress.elapsedTimeMs,
          requestStartedAt,
          responseReceivedAt,
          previousSession.displayStartedAt
        ),
        progress
      )
    )
  }

  function handleRejectedRequest(
    error: unknown,
    answer?: string
  ): boolean {
    if (handleUnavailableError(error)) {
      return true
    }

    if (error instanceof ApiError && error.status === 409) {
      setErrorMessage(
        'Wait for the starting countdown to finish.' +
        (answer ? ` Unsubmitted answer: "${answer}".` : '')
      )

      return true
    }

    if (error instanceof ApiError && error.status === 400) {
      setErrorMessage(
        'The request was rejected. Please try again.' +
        (answer ? ` Unsubmitted answer: "${answer}".` : '')
      )

      return true
    }

    if (error instanceof ApiError && error.status === 429) {
      const cancelled = queue.cancelWaiting()

      syncQueueCounts()

      const unsubmitted = [
        ...(answer ? [answer] : []),
        ...cancelled.map(item => item.answer)
      ]

      setErrorMessage(
        'Too many requests. Please wait a moment and try again.' +
        (
          unsubmitted.length > 0
            ? ` Unsubmitted: ${unsubmitted.map(
                value => `"${value}"`
              ).join(', ')}.`
            : ''
        )
      )

      return true
    }

    return false
  }

  async function recoverProgress() {
    const runtime = runtimeRef.current

    changeControlAction('recover')

    try {
      const requestStartedAt = performance.now()

      const response = await getCurrentSession(
        sessionKey,
        AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      )

      if (runtime.disposed) {
        return
      }

      applyProgress(response, requestStartedAt)

      changeRecoveryRequired(false)
      setErrorMessage(null)

      const unconfirmed =
        runtime.unconfirmedAnswers.splice(0)

      if (
        response.sessionStatus === 'active' &&
        !runtime.unavailable
      ) {
        setRecoveryNotice(
          'Game progress refreshed. ' +
          (
            unconfirmed.length > 0
              ? `Unconfirmed: ${unconfirmed.map(
                  answer => `"${answer}"`
                ).join(', ')}. Retry if needed.`
              : 'You can retry your last action if needed.'
          )
        )
      }
    } catch (error) {
      if (
        !runtime.disposed &&
        !handleUnavailableError(error)
      ) {
        changeRecoveryRequired(true)

        setErrorMessage(
          'Unable to synchronize your game. ' +
          'Check your connection and try again.'
        )
      }
    } finally {
      if (!runtime.disposed) {
        changeControlAction(null)
      }
    }
  }

  async function recoverFailedSubmissions() {
    const runtime = runtimeRef.current
    const failed = runtime.failed.splice(0)

    runtime.unconfirmedAnswers.push(
      ...failed.map(submission => submission.answer)
    )

    if (
      !runtime.disposed &&
      !runtime.unavailable &&
      !isFinalized(runtime.progress)
    ) {
      await recoverProgress()
    }

    for (const submission of failed) {
      queue.complete(submission.id, null)
    }

    if (!runtime.disposed) {
      syncQueueCounts()
      processQueue()
    }
  }

  function processQueue() {
    const runtime = runtimeRef.current

    if (runtime.disposed) {
      return
    }

    // If a request failed unexpectedly, wait for the
    // remaining requests before recovering the session.
    if (runtime.failed.length > 0) {
      if (
        queue.inFlightCount === runtime.failed.length &&
        runtime.controlAction === null
      ) {
        void recoverFailedSubmissions()
      }

      return
    }

    if (
      runtime.unavailable ||
      isFinalized(runtime.progress) ||
      hasSessionExpired(expiresAt)
    ) {
      queue.cancelWaiting()
      syncQueueCounts()
      return
    }

    while (canOperate()) {
      const submission = queue.beginNext()

      if (submission === null) {
        break
      }

      void sendSubmission(submission)
    }

    syncQueueCounts()
  }

  async function sendSubmission(
    submission: QueuedSubmission
  ) {
    const runtime = runtimeRef.current

    let response: SubmitAnswerResponse | null = null
    let needsRecovery = false

    try {
      const requestStartedAt = performance.now()

      response = await submitAnswerRequest(
        sessionKey,
        { answer: submission.answer },
        AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      )

      if (!runtime.disposed) {
        applyProgress(response, requestStartedAt)
      }
    } catch (error) {
      if (
        !runtime.disposed &&
        !runtime.unavailable &&
        !isFinalized(runtime.progress) &&
        !handleRejectedRequest(error, submission.answer)
      ) {
        runtime.failed.push(submission)

        changeRecoveryRequired(true)

        needsRecovery = true
      }
    }

    if (!needsRecovery) {
      queue.complete(submission.id, response)
    }

    if (!runtime.disposed) {
      syncQueueCounts()
      processQueue()
    }
  }

  function submitAnswer(
    input: string
  ): Promise<SubmitAnswerResponse | null> | null {
    if (!canOperate()) {
      return null
    }

    const submission = queue.enqueue(input)

    if (submission === null) {
      return null
    }

    setErrorMessage(null)
    setRecoveryNotice(null)

    processQueue()

    return submission.result
  }

  async function giveUp() {
    if (
      !canOperate() ||
      queue.pendingCount > 0
    ) {
      return null
    }

    changeControlAction('give-up')
    setErrorMessage(null)
    setRecoveryNotice(null)

    try {
      const requestStartedAt = performance.now()

      const response = await giveUpRequest(
        sessionKey,
        AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      )

      applyProgress(response, requestStartedAt)

      return response
    } catch (error) {
      if (!handleRejectedRequest(error)) {
        changeRecoveryRequired(true)
        await recoverProgress()
      }

      return null
    } finally {
      if (!runtimeRef.current.disposed) {
        changeControlAction(null)
      }
    }
  }

  async function recoverSession() {
    const runtime = runtimeRef.current

    if (
      runtime.disposed ||
      runtime.unavailable ||
      isFinalized(runtime.progress) ||
      hasSessionExpired(expiresAt) ||
      !runtime.requiresRecovery ||
      runtime.controlAction !== null ||
      queue.inFlightCount !== 0
    ) {
      return
    }

    setErrorMessage(null)
    setRecoveryNotice(null)

    await recoverProgress()

    processQueue()
  }

  return {
    acceptedAnswers,
    gameResult,
    displayStartedAt,
    isFinished,
    isUnavailable,
    isBusy,
    isQueueFull,
    pendingSubmissionCount: queueCounts.pending,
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