import { useEffect, useState } from 'react'
import type { GameResult } from '../../types/game'
import { formatElapsedTime } from '../../utils/formatElapsedTime'
import { formatShareResults } from '../../utils/formatShareResults'
import { copyToClipboard } from '../../utils/copyToClipboard'
import type { GameStatisticsState } from '../../hooks/useGameStatistics'
import Modal from '../Modal/Modal'
import CompletionTimeChart from '../CompletionTimeChart/CompletionTimeChart'
import './GameResults.css'

interface GameResultsProps {
  isOpen: boolean
  result: GameResult
  statisticsState: GameStatisticsState
  onRetryStatistics: () => void
  onClose: () => void
  onAfterClose: () => void
}

type ChartMode = 'normal' | 'hard'

type CopyStatus = 'idle' | 'copying' | 'copied' | 'error'

const COPY_FEEDBACK_DURATION_MS = 2000

function GameResults({
  isOpen,
  result,
  statisticsState,
  onRetryStatistics,
  onClose,
  onAfterClose
}: GameResultsProps) {
  const {
    status,
    targetCount,
    acceptedAnswers,
    elapsedTimeMs,
    normalCompletionTimeMs,
    hardCompletionTimeMs
  } = result

  const correctCount = acceptedAnswers.length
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

  const selectedCompletionTimeMs =
    chartMode === 'normal'
      ? normalCompletionTimeMs
      : hardCompletionTimeMs

  const histogram =
    statisticsState.status === 'ready'
      ? statisticsState.statistics[chartMode]
      : null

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

    const shareText = formatShareResults(result)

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

          {histogram !== null ? (
            <>
              <CompletionTimeChart
                counts={histogram.counts}
                bucketSizeMs={histogram.bucketSizeMs}
                unfinishedCount={histogram.unfinishedCount}
                elapsedTimeMs={selectedCompletionTimeMs}
              />

              <div className="results-statistics-summary">
                <span>
                  {histogram.completedCount.toLocaleString()} completed
                  {' · '}
                  {histogram.unfinishedCount.toLocaleString()} unfinished
                </span>

                <span>
                  Completion rate:{' '}
                  {histogram.completionRatePercent === null
                    ? '—'
                    : `${histogram.completionRatePercent.toFixed(1)}%`}
                </span>
              </div>
            </>
          ) : statisticsState.status === 'error' ? (
            <div className="results-statistics-state">
              <p
                className="results-statistics-error"
                role="alert"
              >
                {statisticsState.message}
              </p>

              {statisticsState.canRetry && (
                <button
                  type="button"
                  className="button button--secondary button--pressable"
                  onClick={onRetryStatistics}
                >
                  Retry statistics
                </button>
              )}
            </div>
          ) : (
            <div
              className="results-statistics-state"
              role="status"
            >
              Loading statistics...
            </div>
          )}
        </section>

        <div className="results-actions">
          <button
            type="button"
            className="button button--primary button--full-width button--pressable"
            onClick={handleShareResults}
            disabled={copyStatus === 'copying'}
          >
            {copyStatus === 'copying'
              ? 'Copying...'
              : 'Share results'}
          </button>

          <button
            type="button"
            className="button button--secondary button--full-width button--pressable"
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