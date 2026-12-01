import { useEffect, useState } from 'react'
import type { GameResult, TargetCount } from '../../types/game'
import { formatElapsedTime } from '../../utils/formatElapsedTime'
import { formatShareResults } from '../../utils/formatShareResults'
import { copyToClipboard } from '../../utils/copyToClipboard'
import { sampleCompletionHistograms } from '../../data/sampleCompletionHistogram'
import Modal from '../Modal/Modal'
import CompletionTimeChart from './CompletionTimeChart'
import './GameResults.css'

interface GameResultsProps {
  isOpen: boolean
  challengeNumber: number
  status: GameResult['status']
  elapsedTimeMs: number
  normalSplitTimeMs: number | null
  correctCount: number
  targetCount: TargetCount
  onClose: () => void
  onAfterClose: () => void
}

type ChartMode = 'normal' | 'hard'

type CopyStatus = 'idle' | 'copying' | 'copied' | 'error'

const COPY_FEEDBACK_DURATION_MS = 2000

function GameResults({
  isOpen,
  challengeNumber,
  status,
  elapsedTimeMs,
  normalSplitTimeMs,
  correctCount,
  targetCount,
  onClose,
  onAfterClose
}: GameResultsProps) {
  const isCompleted = status === 'completed'
  const isHardMode = targetCount === 20

  const difficulty = isHardMode
    ? 'Hard Mode'
    : 'Normal Mode'

  const [chartMode, setChartMode] = useState<ChartMode>(
    isHardMode ? 'hard' : 'normal'
  )

  const [copyStatus, setCopyStatus] =
    useState<CopyStatus>('idle')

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

  useEffect(() => {
    if (copyStatus !== 'copied') {
      return
    }

    const timeoutId = window.setTimeout(() => {
      setCopyStatus('idle')
    }, COPY_FEEDBACK_DURATION_MS)

    return () => {
      window.clearTimeout(timeoutId)
    }
  }, [copyStatus])

  async function handleShareResults() {
    setCopyStatus('copying')

    const shareText = formatShareResults({
      challengeNumber,
      targetCount,
      correctCount,
      normalCompletionTimeMs,
      hardCompletionTimeMs
    })

    try {
      await copyToClipboard(shareText)
      setCopyStatus('copied')
    } catch {
      setCopyStatus('error')
    }
  }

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
      onAfterClose={onAfterClose}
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

        <div className="results-actions">
          <button
            type="button"
            className="results-share-button"
            onClick={handleShareResults}
            disabled={copyStatus === 'copying'}
          >
            {copyStatus === 'copying'
              ? 'Copying...'
              : 'Share results'}
          </button>

          <button
            type="button"
            className="results-view-button"
            onClick={onClose}
          >
            View answers
          </button>

          <p
            className={`results-copy-feedback results-copy-feedback--${copyStatus}`}
            role="status"
          >
            {copyStatus === 'copied'
              ? 'Copied!'
              : copyStatus === 'error'
                ? 'Unable to copy results. Please try again.'
                : ''}
          </p>
        </div>
      </div>
    </Modal>
  )
}

export default GameResults