import { useState } from 'react'
import type { GameResult, TargetCount } from '../../types/game'
import { formatElapsedTime } from '../../utils/formatElapsedTime'
import { sampleCompletionHistograms } from '../../data/sampleCompletionHistogram'
import Modal from '../Modal/Modal'
import CompletionTimeChart from './CompletionTimeChart'
import './GameResults.css'

interface GameResultsProps {
  isOpen: boolean
  status: GameResult['status']
  elapsedTimeMs: number
  normalSplitTimeMs: number | null
  correctCount: number
  targetCount: TargetCount
  onClose: () => void
}

type ChartMode = 'normal' | 'hard'

function GameResults({
  isOpen,
  status,
  elapsedTimeMs,
  normalSplitTimeMs,
  correctCount,
  targetCount,
  onClose
}: GameResultsProps) {
  const isCompleted = status === 'completed'
  const isHardMode = targetCount === 20

  const difficulty = isHardMode
    ? 'Hard Mode'
    : 'Normal Mode'

  const [chartMode, setChartMode] = useState<ChartMode>(
    isHardMode ? 'hard' : 'normal'
  )

  const normalCompletionTimeMs = isHardMode
    ? normalSplitTimeMs
    : isCompleted
      ? elapsedTimeMs
      : null

  const hardCompletionTimeMs =
    isHardMode && isCompleted ? elapsedTimeMs : null

  const selectedCompletionTimeMs =
    chartMode === 'normal'
      ? normalCompletionTimeMs
      : hardCompletionTimeMs

  const histogram = sampleCompletionHistograms[chartMode]

  return (
    <Modal
      isOpen={isOpen}
      title={isCompleted ? 'Great job!' : 'Nice try!'}
      headingIcon={
        isCompleted ? (
          <span
            className="results-success-icon"
            aria-hidden="true"
          >
            ✓
          </span>
        ) : undefined
      }
      onClose={onClose}
    >
      <div className="game-results">
        <p className="results-description">
          {isCompleted
            ? "You've completed today's NameTendle!"
            : `You found ${correctCount} out of ${targetCount} answers.`}
        </p>

        <span className="results-difficulty">
          {difficulty}
        </span>

        <section className="results-time">
          <span className="results-stat-label">
            {isCompleted ? 'Completion time' : 'Time played'}
          </span>

          <strong className="results-time-value">
            {formatElapsedTime(elapsedTimeMs)}
          </strong>
        </section>

        <section
          className="results-comparison"
          aria-labelledby="results-comparison-title"
        >
          <h3
            id="results-comparison-title"
            className="results-comparison-title"
          >
            Today's completion times
          </h3>

          {isHardMode && (
            <>
              <div
                className="results-chart-selector"
                role="group"
                aria-label="Comparison difficulty"
              >
                <button
                  type="button"
                  className="results-chart-option"
                  aria-pressed={chartMode === 'normal'}
                  onClick={() => setChartMode('normal')}
                >
                  Normal (10)
                </button>

                <button
                  type="button"
                  className="results-chart-option"
                  aria-pressed={chartMode === 'hard'}
                  onClick={() => setChartMode('hard')}
                >
                  Hard (20)
                </button>
              </div>

              <div
                className="results-chart-time"
                aria-live="polite"
              >
                <span className="results-stat-label">
                  Your {chartMode} mode time
                </span>

                <strong className="results-chart-time-value">
                  {selectedCompletionTimeMs !== null
                    ? formatElapsedTime(selectedCompletionTimeMs)
                    : 'Not completed'}
                </strong>
              </div>
            </>
          )}

          <CompletionTimeChart
            counts={histogram.counts}
            bucketSizeMs={histogram.bucketSizeMs}
            elapsedTimeMs={selectedCompletionTimeMs}
            isPreview
          />
        </section>

        <button
          type="button"
          className="results-view-button"
          onClick={onClose}
        >
          View answers
        </button>
      </div>
    </Modal>
  )
}

export default GameResults