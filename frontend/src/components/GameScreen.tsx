import { useRef, useState } from 'react'
import GameTimer from './GameTimer'
import './GameScreen.css'

interface GameScreenProps {
  targetCount: 10 | 20
}

function GameScreen({ targetCount }: GameScreenProps) {
  const [answer, setAnswer] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  function clearAnswer() {
    setAnswer('')
    inputRef.current?.focus()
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
        onSubmit={(event) => event.preventDefault()}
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
            autoFocus
          />

          <button
            type="button"
            className="clear-button"
            onClick={clearAnswer}
            disabled={!answer}
            aria-label="Clear answer"
          >
            ×
          </button>
        </div>

        <button
          type="submit"
          className="submit-button"
          disabled={!answer.trim()}
        >
          Submit
        </button>
      </form>

      <div className="answer-feedback" aria-live="polite"></div>

      <section className="game-progress">
        <div className="progress-label">
          <span>Progress</span>
          <span>0 / {targetCount}</span>
        </div>

        <progress value={0} max={targetCount} aria-label="Game progress" />
      </section>

      <ol
        className={`answer-list ${targetCount === 20 ? 'two-columns' : ''}`}
      >
        {Array.from({ length: targetCount }, (_, index) => (
          <li className="answer-slot" key={index}>
            <span className="answer-number">{index + 1}.</span>
            <span className="answer-placeholder">—</span>
          </li>
        ))}
      </ol>

      <button type="button" className="give-up-button">
        Give up
      </button>
    </main>
  )
}

export default GameScreen