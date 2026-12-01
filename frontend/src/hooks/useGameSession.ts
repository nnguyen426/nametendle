import { useState } from 'react'
import type { Answer } from '../types/answer'
import type { GameResult, TargetCount } from '../types/game'
import { validateAnswer } from '../utils/validateAnswer'
import type { ValidationResult } from '../utils/validateAnswer'
import { createGameResult } from '../utils/createGameResult'

interface UseGameSessionOptions {
  challengeNumber: number
  targetCount: TargetCount
  startedAt: number
  validAnswers: readonly Answer[]
}

interface GameSessionState {
  acceptedAnswers: readonly Answer[]
  normalSplitTimeMs: number | null
  gameResult: GameResult | null
}

export function useGameSession({
  challengeNumber,
  targetCount,
  startedAt,
  validAnswers
}: UseGameSessionOptions) {
  const [session, setSession] = useState<GameSessionState>({
    acceptedAnswers: [],
    normalSplitTimeMs: null,
    gameResult: null
  })

  const {
    acceptedAnswers,
    normalSplitTimeMs,
    gameResult
  } = session

  const isFinished = gameResult !== null

  function submitAnswer(input: string): ValidationResult | null {
    if (!input.trim() || isFinished) {
      return null
    }

    const submittedAt = performance.now()

    const result = validateAnswer(
      input,
      validAnswers,
      acceptedAnswers
    )

    if (result.status !== 'correct') {
      return result
    }

    const nextAcceptedAnswers = [
      ...acceptedAnswers,
      result.answer
    ]

    const nextNormalSplitTimeMs =
      targetCount === 20 && nextAcceptedAnswers.length === 10
        ? submittedAt - startedAt
        : normalSplitTimeMs

    const nextGameResult =
      nextAcceptedAnswers.length >= targetCount
        ? createGameResult({
            challengeNumber,
            targetCount,
            status: 'completed',
            acceptedAnswers: nextAcceptedAnswers,
            startedAt,
            finishedAt: submittedAt,
            normalSplitTimeMs: nextNormalSplitTimeMs
          })
        : null

    setSession({
      acceptedAnswers: nextAcceptedAnswers,
      normalSplitTimeMs: nextNormalSplitTimeMs,
      gameResult: nextGameResult
    })

    return result
  }

  function giveUp() {
    if (isFinished) {
      return
    }

    const finishedAt = performance.now()

    setSession({
      ...session,
      gameResult: createGameResult({
        challengeNumber,
        targetCount,
        status: 'gave-up',
        acceptedAnswers,
        startedAt,
        finishedAt,
        normalSplitTimeMs
      })
    })
  }

  return {
    acceptedAnswers,
    gameResult,
    isFinished,
    submitAnswer,
    giveUp
  }
}