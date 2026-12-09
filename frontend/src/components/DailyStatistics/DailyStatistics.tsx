import type {
  CompletionHistogramResponse,
  SessionStatisticsResponse
} from '../../types/api'
import RankedAnswerList from '../RankedAnswerList/RankedAnswerList'
import './DailyStatistics.css'

interface DailyStatisticsProps {
  prompt: string
  statistics: SessionStatisticsResponse
  onBack: () => void
  onClose: () => void
}

interface ModeSummaryProps {
  title: string
  histogram: CompletionHistogramResponse
}

function ModeSummary({
  title,
  histogram
}: ModeSummaryProps) {
  const completionRate =
    histogram.completionRatePercent === null
      ? '—'
      : `${histogram.completionRatePercent.toFixed(1)}%`

  return (
    <div className="daily-statistics-mode">
      <span className="daily-statistics-mode-label">
        {title}
      </span>

      <strong className="daily-statistics-mode-count">
        {histogram.completedCount.toLocaleString()}
      </strong>

      <span className="daily-statistics-mode-rate">
        {completionRate === '—'
          ? 'No finalized outcomes'
          : `${completionRate} completed`}
      </span>
    </div>
  )
}

function DailyStatistics({
  prompt,
  statistics,
  onBack,
  onClose
}: DailyStatisticsProps) {
  return (
    <div className="daily-statistics">
      <p className="daily-statistics-description">
        Daily #{statistics.challengeNumber}
        {' · '}
        {prompt}
      </p>

      <section
        className="daily-statistics-summary"
        aria-label="Completion statistics"
      >
        <ModeSummary
          title="Normal completions"
          histogram={statistics.normal}
        />

        <ModeSummary
          title="Hard completions"
          histogram={statistics.hard}
        />
      </section>

      <div className="daily-statistics-rankings">
        <RankedAnswerList
          title="Most common answers"
          answers={statistics.mostCommonAnswers}
        />

        <RankedAnswerList
          title="Least common answers"
          answers={statistics.rarestAnswers}
        />
      </div>

      <div className="daily-statistics-actions">
        <button
          type="button"
          className="button button--secondary button--full-width button--pressable"
          onClick={onBack}
        >
          Back to results
        </button>

        <button
          type="button"
          className="button button--primary button--full-width button--pressable"
          onClick={onClose}
        >
          View answers
        </button>
      </div>
    </div>
  )
}

export default DailyStatistics