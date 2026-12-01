import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { Answer } from '../types/answer'
import type { GameResult, TargetCount } from '../types/game'
import { sampleAnswers } from '../data/sampleAnswers'
import { validateAnswer } from '../utils/validateAnswer'
import type { ValidationResult } from '../utils/validateAnswer'
import GameTimer from './GameTimer'
import GameResults from './GameResults/GameResults'
import GiveUpConfirmation from './GiveUpConfirmation/GiveUpConfirmation'
import './GameScreen.css'

interface GameScreenProps {
  challengeNumber: number
  targetCount: TargetCount
  hideTimer: boolean
  startedAt: number
}

interface AnswerFeedback {
  status: ValidationResult['status']
  submissionId: number
}

type ResultsVisibility = 'pending' | 'open' | 'closed'
type GiveUpVisibility = 'closed' | 'open' | 'closing'

const RESULTS_OPEN_DELAY_MS = 400

const feedbackMessages = {
  correct: 'Correct!',
  incorrect: 'Answer not accepted.',
  duplicate: 'Already submitted!'
}

function GameScreen({
  challengeNumber,
  targetCount,
  hideTimer,
  startedAt
}: GameScreenProps) {
  const [answer, setAnswer] = useState('')
  const [acceptedAnswers, setAcceptedAnswers] = useState<Answer[]>([])
  const [feedback, setFeedback] = useState<AnswerFeedback | null>(null)

  const [normalSplitTimeMs, setNormalSplitTimeMs] =
    useState<number | null>(null)

  const [gameResult, setGameResult] =
    useState<GameResult | null>(null)

  const [resultsVisibility, setResultsVisibility] =
    useState<ResultsVisibility>('pending')

  const [giveUpVisibility, setGiveUpVisibility] =
    useState<GiveUpVisibility>('closed')

  const inputRef = useRef<HTMLInputElement>(null)
  const resultsButtonRef = useRef<HTMLButtonElement>(null)

  const isFinished = gameResult !== null

  useEffect(() => {
    if (!gameResult || giveUpVisibility !== 'closed') {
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
  }, [gameResult, giveUpVisibility])

  function clearAnswer() {
    setAnswer('')
    inputRef.current?.focus()
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!answer.trim() || isFinished) {
      return
    }

    const submittedAt = performance.now()

    const result = validateAnswer(
      answer,
      sampleAnswers,
      acceptedAnswers
    )

    setFeedback((previous) => ({
      status: result.status,
      submissionId: (previous?.submissionId ?? 0) + 1
    }))

    if (result.status === 'correct') {
      const nextAcceptedAnswers = [
        ...acceptedAnswers,
        result.answer
      ]

      setAcceptedAnswers(nextAcceptedAnswers)

      clearAnswer()

      if (
        targetCount === 20 &&
        nextAcceptedAnswers.length === 10
      ) {
        setNormalSplitTimeMs(submittedAt - startedAt)
      }

      if (nextAcceptedAnswers.length >= targetCount) {
        setGameResult({
          status: 'completed',
          finishedAt: submittedAt
        })
      }
    } else if (result.status === 'duplicate') {
      clearAnswer()
    } else {
      inputRef.current?.focus()
    }
  }

  function handleGiveUp() {
    if (isFinished || giveUpVisibility !== 'closed') {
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

  function handleConfirmGiveUp() {
    if (isFinished || giveUpVisibility !== 'open') {
      return
    }

    setGameResult({
      status: 'gave-up',
      finishedAt: performance.now()
    })

    setAnswer('')
    setFeedback(null)
    setGiveUpVisibility('closing')
  }

  function handleGiveUpAfterClose() {
    if (giveUpVisibility !== 'closing') {
      return
    }

    setGiveUpVisibility('closed')

    if (!isFinished) {
      inputRef.current?.focus()
    }
  }

  return (
    <main className="game-screen">
      <section className="game-prompt">
        <p className="prompt-label">Name {targetCount}</p>
        <h2>Fast food chains that serve burgers</h2>
      </section>

      {!hideTimer && (
        <GameTimer
          startedAt={startedAt}
          finishedAt={gameResult?.finishedAt ?? null}
        />
      )}

      <form
        className="answer-form"
        onSubmit={handleSubmit}
      >
        <div className="answer-input-container">
          <input
            ref={inputRef}
            type="text"
            value={answer}
            onChange={(event) => setAnswer(event.target.value)}
            placeholder="Enter an answer..."
            aria-label="Your answer"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            disabled={isFinished}
            autoFocus
          />

          <button
            type="button"
            className="clear-button"
            onClick={clearAnswer}
            disabled={!answer || isFinished}
            aria-label="Clear answer"
          >
            ×
          </button>
        </div>

        <button
          type="submit"
          className="submit-button"
          disabled={!answer.trim() || isFinished}
        >
          Submit
        </button>
      </form>

      <div className="answer-feedback" aria-live="polite">
        {!isFinished && feedback && (
          <span
            key={feedback.submissionId}
            className={`feedback-message feedback-message--${feedback.status}`}
          >
            {feedbackMessages[feedback.status]}
          </span>
        )}
      </div>

      <section className="game-progress">
        <div className="progress-label">
          <span>Progress</span>
          <span>
            {acceptedAnswers.length} / {targetCount}
          </span>
        </div>

        <div
          className="progress-track"
          role="progressbar"
          aria-label="Game progress"
          aria-valuemin={0}
          aria-valuemax={targetCount}
          aria-valuenow={acceptedAnswers.length}
          aria-valuetext={`${acceptedAnswers.length} of ${targetCount} answers`}
        >
          <div
            className="progress-fill"
            style={{
              transform: `scaleX(${acceptedAnswers.length / targetCount})`
            }}
          />
        </div>
      </section>

      <ol
        className={`answer-list ${
          targetCount === 20 ? 'two-columns' : ''
        }`}
      >
        {Array.from({ length: targetCount }, (_, index) => {
          const acceptedAnswer = acceptedAnswers[index]

          return (
            <li
              className={`answer-slot ${
                acceptedAnswer ? 'answer-slot--filled' : ''
              }`}
              key={index}
            >
              <span className="answer-number">
                {index + 1}.
              </span>

              {acceptedAnswer ? (
                <>
                  <span className="answer-value">
                    {acceptedAnswer.name}
                  </span>

                  <span
                    className="answer-checkmark"
                    aria-hidden="true"
                  >
                    ✓
                  </span>
                </>
              ) : (
                <span className="answer-placeholder">—</span>
              )}
            </li>
          )
        })}
      </ol>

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
            className="view-results-button"
            disabled={resultsVisibility === 'pending'}
            onClick={() => setResultsVisibility('open')}
          >
            View results
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="give-up-button"
          onClick={handleGiveUp}
        >
          Give up
        </button>
      )}

      <GiveUpConfirmation
        isOpen={giveUpVisibility === 'open'}
        onCancel={handleCancelGiveUp}
        onConfirm={handleConfirmGiveUp}
        onAfterClose={handleGiveUpAfterClose}
      />

      {gameResult && (
        <GameResults
          isOpen={resultsVisibility === 'open'}
          challengeNumber={challengeNumber}
          status={gameResult.status}
          elapsedTimeMs={gameResult.finishedAt - startedAt}
          normalSplitTimeMs={normalSplitTimeMs}
          correctCount={acceptedAnswers.length}
          targetCount={targetCount}
          onClose={() => setResultsVisibility('closed')}
          onAfterClose={() => resultsButtonRef.current?.focus()}
        />
      )}
    </main>
  )
}

export default GameScreen