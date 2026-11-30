import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import type { Answer } from '../types/answer'
import { sampleAnswers } from '../data/sampleAnswers'
import { validateAnswer } from '../utils/validateAnswer'
import type { ValidationResult } from '../utils/validateAnswer'
import GameTimer from './GameTimer'
import './GameScreen.css'

interface GameScreenProps {
  targetCount: 10 | 20
}

interface AnswerFeedback {
  status: ValidationResult['status']
  submissionId: number
}

type GameResult = {
  status: 'completed' | 'gave-up'
  finishedAt: number
}

const feedbackMessages = {
  correct: 'Correct!',
  incorrect: 'Answer not accepted.',
  duplicate: 'Already submitted!'
}

function GameScreen({ targetCount }: GameScreenProps) {
  const [answer, setAnswer] = useState('')
  const [acceptedAnswers, setAcceptedAnswers] = useState<Answer[]>([])
  const [feedback, setFeedback] = useState<AnswerFeedback | null>(null)

  const [startedAt] = useState(() => performance.now())
  const [gameResult, setGameResult] = useState<GameResult | null>(null)

  const inputRef = useRef<HTMLInputElement>(null)

  const isFinished = gameResult !== null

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
    if (isFinished) {
      return
    }

    const confirmed = window.confirm(
      'Are you sure you want to give up?'
    )

    if (!confirmed) {
      inputRef.current?.focus()
      return
    }

    setGameResult({
      status: 'gave-up',
      finishedAt: performance.now()
    })

    setAnswer('')
    setFeedback(null)
  }

  return (
    <main className="game-screen">
      <header className="game-header">
        <h1>NameTendle</h1>
        <span>Daily #1</span>
      </header>

      <section className="game-prompt">
        <p className="prompt-label">Name {targetCount}</p>
        <h2>Fast food chains that serve burgers</h2>
      </section>

      <GameTimer
        startedAt={startedAt}
        finishedAt={gameResult?.finishedAt ?? null}
      />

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
        {feedback && (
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
        <div
          className={`game-outcome game-outcome--${gameResult.status}`}
          role="status"
        >
          {gameResult.status === 'completed'
            ? 'Challenge complete!'
            : 'Challenge ended.'}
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
    </main>
  )
}

export default GameScreen