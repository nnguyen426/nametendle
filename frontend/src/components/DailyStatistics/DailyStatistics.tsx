import type {
  CompletionHistogramResponse,
  SessionStatisticsResponse
} from '../../types/api'
import RankedAnswerList from '../RankedAnswerList/RankedAnswerList'
import './DailyStatistics.css'

interface DailyStatisticsProps {
  statistics: SessionStatisticsResponse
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
  statistics
}: DailyStatisticsProps) {
  return (
    <div className="daily-statistics">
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
    </div>
  )
}

export default DailyStatistics