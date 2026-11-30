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

const feedbackMessages = {
  correct: 'Correct!',
  incorrect: 'Answer not accepted.',
  duplicate: 'Already submitted!'
}

function GameScreen({ targetCount }: GameScreenProps) {
  const [answer, setAnswer] = useState('')
  const [acceptedAnswers, setAcceptedAnswers] = useState<Answer[]>([])
  const [feedback, setFeedback] = useState<AnswerFeedback | null>(null)

  const inputRef = useRef<HTMLInputElement>(null)

  const isComplete = acceptedAnswers.length >= targetCount

  function clearAnswer() {
    setAnswer('')
    inputRef.current?.focus()
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!answer.trim() || isComplete) {
      return
    }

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
      setAcceptedAnswers((previous) => [
        ...previous,
        result.answer
      ])

      clearAnswer()
    } else if (result.status === 'duplicate') {
      clearAnswer()
    } else {
      inputRef.current?.focus()
    }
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

      <GameTimer />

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
            disabled={isComplete}
            autoFocus
          />

          <button
            type="button"
            className="clear-button"
            onClick={clearAnswer}
            disabled={!answer || isComplete}
            aria-label="Clear answer"
          >
            ×
          </button>
        </div>

        <button
          type="submit"
          className="submit-button"
          disabled={!answer.trim() || isComplete}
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

      <button type="button" className="give-up-button">
        Give up
      </button>
    </main>
  )
}

export default GameScreen