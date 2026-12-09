import {
  createCompletionChartBuckets,
  getHistogramBucketIndex
} from '../../utils/histogram'
import './CompletionTimeChart.css'

interface CompletionTimeChartProps {
  counts: readonly number[]
  bucketSizeMs: number
  unfinishedCount: number
  elapsedTimeMs: number | null
}

function CompletionTimeChart({
  counts,
  bucketSizeMs,
  unfinishedCount,
  elapsedTimeMs
}: CompletionTimeChartProps) {
  const buckets = createCompletionChartBuckets(
    counts,
    bucketSizeMs,
    unfinishedCount
  )

  if (buckets === null) {
    return (
      <p className="completion-chart-note">
        Completion time comparison is unavailable.
      </p>
    )
  }

  if (buckets.every(bucket => bucket.count === 0)) {
    return (
      <p className="completion-chart-note">
        No finalized outcomes yet.
      </p>
    )
  }

  const playerBucketIndex =
    elapsedTimeMs === null
      ? counts.length
      : getHistogramBucketIndex(
          elapsedTimeMs,
          bucketSizeMs,
          counts.length
        )

  const playerBucket =
    playerBucketIndex === null
      ? null
      : buckets[playerBucketIndex] ?? null

  const chartDescription = buckets
    .map(bucket =>
      `${bucket.label}: ${bucket.count} sessions`
    )
    .join('; ')

  return (
    <figure
      className="completion-chart"
      aria-label="Completion time distribution"
    >
      <div
        className="completion-chart-columns"
        role="img"
        aria-label={chartDescription}
      >
        {buckets.map(bucket => {
          const isPlayerBucket =
            bucket.index === playerBucketIndex

          const isUnfinished =
            bucket.index === counts.length

          const isOverflow =
            bucket.index === counts.length - 1

          const columnClassName = [
            'completion-chart-column',
            isUnfinished
              ? 'completion-chart-column--unfinished'
              : '',
            isOverflow
              ? 'completion-chart-column--overflow'
              : ''
          ].filter(Boolean).join(' ')

          return (
            <div
              className={columnClassName}
              key={bucket.index}
            >
              <div
                className="completion-chart-tooltip"
                aria-hidden="true"
              >
                <span className="completion-chart-tooltip-label">
                  {bucket.label}
                </span>

                <span className="completion-chart-tooltip-count">
                  {bucket.count.toLocaleString()}{' '}
                  {bucket.count === 1 ? 'player' : 'players'}
                </span>
              </div>

              <div
                className={`completion-chart-bar ${
                  isPlayerBucket
                    ? 'completion-chart-bar--highlighted'
                    : ''
                }`}
                style={{
                  height: `${bucket.heightPercentage}%`
                }}
              >
                {isPlayerBucket && (
                  <span className="completion-chart-player-marker">
                    You
                  </span>
                )}
              </div>

              {bucket.axisLabel !== null && (
                <span className="completion-chart-axis-label">
                  {bucket.axisLabel}
                </span>
              )}
            </div>
          )
        })}
      </div>

      {playerBucket ? (
        <div className="completion-chart-legend">
          <span
            className="completion-chart-legend-marker"
            aria-hidden="true"
          />

          <span>
            {elapsedTimeMs === null
              ? 'Your outcome: Unfinished'
              : `Your interval: ${playerBucket.label}`}
          </span>
        </div>
      ) : (
        <p className="completion-chart-note">
          Your completion time is unavailable.
        </p>
      )}
    </figure>
  )
}

export default CompletionTimeChart