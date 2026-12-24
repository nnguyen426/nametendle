import { useEffect, useState } from 'react'
import type { GameResult } from '../../types/game'
import { formatElapsedTime } from '../../utils/formatElapsedTime'
import { formatShareResults } from '../../utils/formatShareResults'
import { copyToClipboard } from '../../utils/copyToClipboard'
import type { GameStatisticsState } from '../../hooks/useGameStatistics'
import { useGameStreaks } from '../../hooks/useGameStreaks'
import Modal from '../Modal/Modal'
import CompletionTimeChart from '../CompletionTimeChart/CompletionTimeChart'
import MoreStatistics from '../MoreStatistics/MoreStatistics'
import StatisticsIcon from '../StatisticsIcon/StatisticsIcon'
import './GameResults.css'

interface GameResultsProps {
  isOpen: boolean
  result: GameResult
  prompt: string
  statisticsState: GameStatisticsState
  onRetryStatistics: () => void
  onClose: () => void
  onAfterClose: () => void
}

type ChartMode = 'normal' | 'hard'

type ResultsView = 'results' | 'statistics'

type CopyStatus = 'idle' | 'copying' | 'copied' | 'error'

const COPY_FEEDBACK_DURATION_MS = 2000

function GameResults({
  isOpen,
  result,
  prompt,
  statisticsState,
  onRetryStatistics,
  onClose,
  onAfterClose
}: GameResultsProps) {

  const streaks = useGameStreaks()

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

  const [view, setView] =
    useState<ResultsView>('results')
  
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

  const visibleStatistics =
    view === 'statistics' &&
    statisticsState.status === 'ready'
      ? statisticsState.statistics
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

  function handleAfterClose() {
    setView('results')
    onAfterClose()
  }

  return (
    <Modal
      isOpen={isOpen}
      className="results-dialog"
      viewKey={view}
      title={
        visibleStatistics !== null
          ? 'More statistics'
          : isCompleted
            ? 'Great job!'
            : 'Nice try!'
      }
      headingIcon={
        visibleStatistics === null && isCompleted ? (
          <span
            className="results-success-icon"
            aria-hidden="true"
          >
            ✓
          </span>
        ) : undefined
      }
      onClose={onClose}
      onAfterClose={handleAfterClose}
    >
      {visibleStatistics !== null ? (
        <MoreStatistics
          prompt={prompt}
          statistics={visibleStatistics}
          onBack={() => setView('results')}
          onClose={onClose}
        />
      ) : (
        <div
          className={`game-results${
            isHardMode ? ' game-results--hard' : ''
          }`}
        >
          <div className="results-body">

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
              className="results-streaks"
              aria-label="Daily streaks"
              aria-live="polite"
            >
              <div className="results-streak">
                <strong className="results-streak-value">
                  <span aria-hidden="true">🔥</span>
                  {streaks?.currentStreak ?? '—'}
                </strong>

                <span className="results-stat-label">
                  Current streak
                </span>
              </div>

              <div className="results-streak">
                <strong className="results-streak-value">
                  <span aria-hidden="true">🏆</span>
                  {streaks?.highestStreak ?? '—'}
                </strong>

                <span className="results-stat-label">
                  Best streak
                </span>
              </div>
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
                      Retry Statistics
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
          </div>

          <div className="results-actions">
            <button
              type="button"
              className="button button--primary button--full-width button--pressable results-compare"
              disabled={statisticsState.status !== 'ready'}
              onClick={() => setView('statistics')}
            >
              <StatisticsIcon variant="line" size={18} />
              Compare Your Results
            </button>

            <button
              type="button"
              className="button button--secondary button--full-width button--pressable"
              onClick={handleShareResults}
              disabled={copyStatus === 'copying'}
            >
              {copyStatus === 'copying'
                ? 'Copying...'
                : copyStatus === 'copied'
                  ? 'Copied!'
                  : copyStatus === 'error'
                    ? 'Copy failed — retry'
                    : 'Share Results'}
            </button>

            <button
              type="button"
              className="button button--secondary button--full-width button--pressable"
              onClick={onClose}
            >
              View Answers
            </button>
          </div>
        </div>
      )}
    </Modal>
  )
}

export default GameResults