import { useEffect, useRef, useState } from 'react'
import type { Challenge } from '../../types/challenge'
import type { TargetCount } from '../../types/game'
import type { SessionProgressResponse } from '../../types/api'
import type { HistorySession } from '../../types/history'
import { useGameSession } from '../../hooks/useGameSession'
import { useGameStatistics } from '../../hooks/useGameStatistics'
import { useStartCountdown } from '../../hooks/useStartCountdown'
import AnswerInput from '../AnswerInput/AnswerInput'
import AnswerFeedback from '../AnswerFeedback/AnswerFeedback'
import type { AnswerFeedbackData } from '../AnswerFeedback/AnswerFeedback'
import GameProgress from '../GameProgress/GameProgress'
import AnswerList from '../AnswerList/AnswerList'
import GameTimer from '../GameTimer/GameTimer'
import GameResults from '../GameResults/GameResults'
import GiveUpConfirmation from '../GiveUpConfirmation/GiveUpConfirmation'
import './GameScreen.css'

interface GameScreenProps {
  sessionKey: string
  challenge: Challenge
  targetCount: TargetCount
  hideTimer: boolean
  startedAt: number
  expiresAt: string
  initialProgress: SessionProgressResponse | null
  historySession: HistorySession
  nextChallengeAvailable: boolean
  onNextChallenge: () => void
}

type ResultsVisibility = 'pending' | 'open' | 'closed'
type GiveUpVisibility = 'closed' | 'open' | 'closing'

const RESULTS_OPEN_DELAY_MS = 400

function GameScreen({
  sessionKey,
  challenge,
  targetCount,
  hideTimer,
  startedAt,
  expiresAt,
  initialProgress,
  historySession,
  nextChallengeAvailable,
  onNextChallenge
}: GameScreenProps) {
  const {
    acceptedAnswers,
    gameResult,
    displayStartedAt,
    isFinished,
    isUnavailable,
    isBusy,
    isQueueFull,
    pendingAction,
    requiresRecovery,
    errorMessage,
    recoveryNotice,
    submitAnswer,
    giveUp,
    recoverSession
  } = useGameSession({
    sessionKey,
    challengeNumber: challenge.number,
    startedAt,
    expiresAt,
    initialProgress,
    historySession
  })

  const countdown = useStartCountdown(startedAt)

  const isStarting =
    countdown > 0 &&
    !isFinished &&
    !isUnavailable

  const {
    state: statisticsState,
    retry: retryStatistics
  } = useGameStatistics(sessionKey, isFinished)

  const [answer, setAnswer] = useState('')

  const [feedback, setFeedback] =
    useState<AnswerFeedbackData | null>(null)

  const wasInitiallyFinished =
    initialProgress?.sessionStatus === 'completed' ||
    initialProgress?.sessionStatus === 'gave-up'

  const [resultsVisibility, setResultsVisibility] =
    useState<ResultsVisibility>(
      wasInitiallyFinished ? 'closed' : 'pending'
    )

  const [giveUpVisibility, setGiveUpVisibility] =
    useState<GiveUpVisibility>('closed')

  const inputRef = useRef<HTMLInputElement>(null)
  const resultsButtonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!isStarting && !isFinished && !isUnavailable) {
      inputRef.current?.focus()
    }
  }, [
    isStarting,
    isFinished,
    isUnavailable
  ])

  useEffect(() => {
    if (
      !gameResult ||
      wasInitiallyFinished ||
      giveUpVisibility !== 'closed'
    ) {
      return
    }

    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches

    const delay =
      gameResult.status === 'completed' && !prefersReducedMotion
        ? RESULTS_OPEN_DELAY_MS
        : 0

    const timeoutId = window.setTimeout(() => {
      setResultsVisibility('open')
    }, delay)

    return () => {
      window.clearTimeout(timeoutId)
    }
  }, [
    gameResult,
    giveUpVisibility,
    wasInitiallyFinished
  ])

  function clearAnswer() {
    setAnswer('')
    inputRef.current?.focus()
  }

  async function handleSubmit() {
    if (
      isStarting ||
      isFinished ||
      isUnavailable ||
      isQueueFull ||
      requiresRecovery ||
      pendingAction === 'give-up' ||
      pendingAction === 'recover' ||
      !answer.trim() ||
      giveUpVisibility !== 'closed'
    ) {
      return
    }

    const submittedAnswer = answer.trim()

    const submission = submitAnswer(submittedAnswer)

    if (submission === null) {
      return
    }

    // Clear the input immediately after accepting the
    // submission into the queue.
    clearAnswer()

    const result = await submission

    if (
      result === null ||
      result.status === 'closed'
    ) {
      return
    }

    if (result.sessionStatus !== 'active') {
      setAnswer('')
      return
    }

    setFeedback(previous => ({
      status: result.status as AnswerFeedbackData['status'],
      submissionId: (previous?.submissionId ?? 0) + 1,
      answer: submittedAnswer
    }))
  }

  function handleGiveUp() {
    if (
      isStarting ||
      isFinished ||
      isUnavailable ||
      isBusy ||
      requiresRecovery ||
      giveUpVisibility !== 'closed'
    ) {
      return
    }

    setGiveUpVisibility('open')
  }

  function handleCancelGiveUp() {
    if (giveUpVisibility !== 'open') {
      return
    }

    setGiveUpVisibility('closing')
  }

  async function handleConfirmGiveUp() {
    if (
      isStarting ||
      isFinished ||
      isUnavailable ||
      isBusy ||
      requiresRecovery ||
      giveUpVisibility !== 'open'
    ) {
      return
    }

    setGiveUpVisibility('closing')
    setFeedback(null)

    const result = await giveUp()

    if (result !== null) {
      setAnswer('')
    }
  }

  function handleGiveUpAfterClose() {
    if (
      giveUpVisibility !== 'closing' &&
      !isUnavailable
    ) {
      return
    }

    setGiveUpVisibility('closed')

    if (!isFinished && !isUnavailable) {
      inputRef.current?.focus()
    }
  }

  return (
    <main className="game-screen">
      <section className="game-prompt">
        <p className="prompt-label">Name {targetCount}</p>
        <h2>{isStarting ? 'Get ready!' : challenge.prompt}</h2>
      </section>

      {isStarting ? (
        <div
          className="game-timer"
          role="status"
          aria-label="Starting countdown"
        >
          {countdown}
        </div>
      ) : !hideTimer && !isUnavailable ? (
        <GameTimer
          displayStartedAt={displayStartedAt}
          finishedElapsedTimeMs={
            gameResult?.elapsedTimeMs ?? null
          }
        />
      ) : null}

      <AnswerInput
        value={answer}
        disabled={
          isStarting ||
          isFinished ||
          isUnavailable ||
          requiresRecovery ||
          pendingAction === 'give-up' ||
          pendingAction === 'recover'
        }
        isBusy={isBusy}
        submitDisabled={isQueueFull}
        inputRef={inputRef}
        onChange={setAnswer}
        onClear={clearAnswer}
        onSubmit={() => void handleSubmit()}
      />

      <AnswerFeedback
        feedback={isFinished || isUnavailable ? null : feedback}
        isSubmitting={pendingAction === 'submit'}
      />

      {isQueueFull && !isFinished && (
        <p className="game-request-status" role="status">
          Answer queue full. Waiting for the server...
        </p>
      )}

      {pendingAction !== null &&
        pendingAction !== 'submit' && (
          <p className="game-request-status" role="status">
            {pendingAction === 'give-up'
              ? 'Ending game...'
              : 'Synchronizing game...'}
          </p>
        )}

      {errorMessage !== null && (
        <p className="game-request-error" role="alert">
          {errorMessage}
        </p>
      )}

      {recoveryNotice !== null && (
        <p className="game-request-status" role="status">
          {recoveryNotice}
        </p>
      )}

      {requiresRecovery && !isUnavailable && (
        <button
          type="button"
          className="button button--secondary button--pressable game-recovery-button"
          disabled={isBusy}
          onClick={() => void recoverSession()}
        >
          {isBusy ? 'Synchronizing...' : 'Retry connection'}
        </button>
      )}

      <GameProgress
        correctCount={acceptedAnswers.length}
        targetCount={targetCount}
      />

      <AnswerList
        acceptedAnswers={acceptedAnswers}
        targetCount={targetCount}
        isFinished={isFinished}
        answerPopularity={
          statisticsState.status === 'ready'
            ? statisticsState.statistics.answerPopularity
            : null
        }
      />
      {isFinished &&
        acceptedAnswers.length > 0 &&
        statisticsState.status === 'loading' && (
          <p className="game-request-status" role="status">
            Loading answer popularity...
          </p>
        )}

      {isFinished &&
        acceptedAnswers.length > 0 &&
        statisticsState.status === 'error' && (
          <p className="game-request-error" role="status">
            {statisticsState.canRetry
              ? 'Answer popularity unavailable. Open results to retry.'
              : 'Answer popularity is no longer available.'}
          </p>
        )}

      {gameResult ? (
        <div className="game-outcome">
          <p
            className={`game-outcome--${gameResult.status}`}
            role="status"
          >
            {gameResult.status === 'completed'
              ? 'Challenge complete!'
              : 'Challenge ended.'}
          </p>

          <button
            ref={resultsButtonRef}
            type="button"
            className="button button--primary view-results-button"
            disabled={resultsVisibility === 'pending'}
            onClick={() => setResultsVisibility('open')}
          >
            View results
          </button>
        </div>
      ) : !isUnavailable ? (
        <button
          type="button"
          className="give-up-button"
          disabled={
            isStarting ||
            isBusy ||
            isUnavailable ||
            requiresRecovery ||
            giveUpVisibility !== 'closed'
          }
          onClick={handleGiveUp}
        >
          Give up
        </button>
      ) : null}

      {(isUnavailable ||
        (nextChallengeAvailable && isFinished)) && (
          <button
            type="button"
            className="button button--secondary button--full-width game-next-challenge-button"
            disabled={isBusy}
            onClick={onNextChallenge}
          >
            {nextChallengeAvailable
              ? "Play today's challenge"
              : 'Return to home'}
          </button>
        )}

      <GiveUpConfirmation
        isOpen={
          giveUpVisibility === 'open' &&
          !isUnavailable
        }
        onCancel={handleCancelGiveUp}
        onConfirm={() => void handleConfirmGiveUp()}
        onAfterClose={handleGiveUpAfterClose}
      />

      {gameResult && (
        <GameResults
          isOpen={resultsVisibility === 'open'}
          result={gameResult}
          prompt={challenge.prompt}
          statisticsState={statisticsState}
          onRetryStatistics={retryStatistics}
          onClose={() => setResultsVisibility('closed')}
          onAfterClose={() => resultsButtonRef.current?.focus()}
        />
      )}
    </main>
  )
}

export default GameScreen