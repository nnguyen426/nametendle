import { useRef, useState } from 'react'
import type { Answer } from '../types/answer'
import type { GameResult } from '../types/game'
import type { SessionProgressResponse } from '../types/api'
import {
  submitAnswer as submitAnswerRequest,
  giveUp as giveUpRequest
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
}

type PendingAction = 'submit' | 'give-up' | null

export function useGameSession({
  sessionId,
  challengeNumber,
  startedAt
}: UseGameSessionOptions) {
  const [session, setSession] = useState<GameSessionState>({
    acceptedAnswers: [],
    gameResult: null
  })

  const [pendingAction, setPendingAction] =
    useState<PendingAction>(null)

  const [errorMessage, setErrorMessage] =
    useState<string | null>(null)

  const [isUnavailable, setIsUnavailable] = useState(false)

  const requestInProgressRef = useRef(false)

  const { acceptedAnswers, gameResult } = session

  const isFinished = gameResult !== null
  const isBusy = pendingAction !== null

  function applyProgress(progress: SessionProgressResponse) {
    const nextAcceptedAnswers: Answer[] =
      progress.acceptedAnswers.map(answer => ({
        id: String(answer.id),
        name: answer.name
      }))

    const status = progress.sessionStatus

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
      setIsUnavailable(true)
      setErrorMessage(
        'This game session has expired.'
      )
    }

    setSession({
      acceptedAnswers: nextAcceptedAnswers,
      gameResult: nextGameResult
    })
  }

  async function executeOperation<
    T extends SessionProgressResponse
  >(
    action: NonNullable<PendingAction>,
    operation: () => Promise<T>
  ): Promise<T | null> {
    if (
      isFinished ||
      isUnavailable ||
      requestInProgressRef.current
    ) {
      return null
    }

    requestInProgressRef.current = true

    setPendingAction(action)
    setErrorMessage(null)

    try {
      const response = await operation()

      applyProgress(response)

      return response
    } catch (error) {
      if (
        error instanceof ApiError &&
        (error.status === 401 || error.status === 410)
      ) {
        setIsUnavailable(true)

        setErrorMessage(
          'This game session is no longer available. ' +
          'Refresh the page to return to the home screen.'
        )
      } else {
        setErrorMessage(
          action === 'submit'
            ? 'Unable to confirm your answer. Please try again.'
            : 'Unable to confirm that the game ended. Please try again.'
        )
      }

      return null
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
      () => submitAnswerRequest(sessionId, {
        answer: input
      })
    )
  }

  function giveUp() {
    return executeOperation(
      'give-up',
      () => giveUpRequest(sessionId)
    )
  }

  return {
    acceptedAnswers,
    gameResult,
    isFinished,
    isUnavailable,
    isBusy,
    pendingAction,
    errorMessage,
    submitAnswer,
    giveUp
  }
}