import { useEffect, useRef, useState } from 'react'
import type { Challenge } from '../../types/challenge'
import type { TargetCount } from '../../types/game'
import { sampleAnswers } from '../../data/sampleAnswers'
import { useGameSession } from '../../hooks/useGameSession'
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
  challenge: Challenge
  targetCount: TargetCount
  hideTimer: boolean
  startedAt: number
}

type ResultsVisibility = 'pending' | 'open' | 'closed'
type GiveUpVisibility = 'closed' | 'open' | 'closing'

const RESULTS_OPEN_DELAY_MS = 400

function GameScreen({
  challenge,
  targetCount,
  hideTimer,
  startedAt
}: GameScreenProps) {
  const {
    acceptedAnswers,
    gameResult,
    isFinished,
    submitAnswer,
    giveUp
  } = useGameSession({
    challengeNumber: challenge.number,
    targetCount,
    startedAt,
    validAnswers: sampleAnswers
  })

  const [answer, setAnswer] = useState('')

  const [feedback, setFeedback] =
    useState<AnswerFeedbackData | null>(null)

  const [resultsVisibility, setResultsVisibility] =
    useState<ResultsVisibility>('pending')

  const [giveUpVisibility, setGiveUpVisibility] =
    useState<GiveUpVisibility>('closed')

  const inputRef = useRef<HTMLInputElement>(null)
  const resultsButtonRef = useRef<HTMLButtonElement>(null)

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

  function handleSubmit() {
    const result = submitAnswer(answer)

    if (result === null) {
      return
    }

    setFeedback((previous) => ({
      status: result.status,
      submissionId: (previous?.submissionId ?? 0) + 1
    }))

    if (
      result.status === 'correct' ||
      result.status === 'duplicate'
    ) {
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

    giveUp()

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
        <h2>{challenge.prompt}</h2>
      </section>

      {!hideTimer && (
        <GameTimer
          startedAt={startedAt}
          finishedAt={gameResult?.finishedAt ?? null}
        />
      )}

      <AnswerInput
        value={answer}
        disabled={isFinished}
        inputRef={inputRef}
        onChange={setAnswer}
        onClear={clearAnswer}
        onSubmit={handleSubmit}
      />

      <AnswerFeedback
        feedback={isFinished ? null : feedback}
      />

      <GameProgress
        correctCount={acceptedAnswers.length}
        targetCount={targetCount}
      />

      <AnswerList
        acceptedAnswers={acceptedAnswers}
        targetCount={targetCount}
      />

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
          result={gameResult}
          onClose={() => setResultsVisibility('closed')}
          onAfterClose={() => resultsButtonRef.current?.focus()}
        />
      )}
    </main>
  )
}

export default GameScreen