import {
  createHistogramBuckets,
  getHistogramBucketIndex
} from '../../utils/histogram'
import './CompletionTimeChart.css'

interface CompletionTimeChartProps {
  counts: readonly number[]
  bucketSizeMs: number
  elapsedTimeMs: number | null
  isPreview?: boolean
}

function CompletionTimeChart({
  counts,
  bucketSizeMs,
  elapsedTimeMs,
  isPreview = false
}: CompletionTimeChartProps) {
  const buckets = createHistogramBuckets(
    counts,
    bucketSizeMs
  )

  if (buckets === null) {
    return (
      <p className="completion-chart-note">
        Completion time comparison is unavailable.
      </p>
    )
  }

  const playerBucketIndex = getHistogramBucketIndex(
    elapsedTimeMs,
    bucketSizeMs,
    buckets.length
  )

  const playerBucket =
    playerBucketIndex === null
      ? null
      : buckets[playerBucketIndex]

  const chartDescription = buckets
    .map((bucket) =>
      `${bucket.label}: ${bucket.count} players`
    )
    .join('; ')

  return (
    <figure
      className="completion-chart"
      aria-label="Completion time distribution"
    >
      {isPreview && (
        <figcaption className="completion-chart-preview">
          Preview · Sample data
        </figcaption>
      )}

      <div
        className="completion-chart-columns"
        role="img"
        aria-label={chartDescription}
      >
        {buckets.map((bucket) => {
          const isPlayerBucket =
            bucket.index === playerBucketIndex

          return (
            <div
              className="completion-chart-column"
              key={bucket.index}
              title={`${bucket.label}: ${bucket.count} players`}
            >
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
            Your interval: {playerBucket.label}
          </span>
        </div>
      ) : (
        <p className="completion-chart-note">
          {elapsedTimeMs === null
            ? 'Only completed games are included in the comparison.'
            : 'Your completion time is unavailable.'}
        </p>
      )}
    </figure>
  )
}

export default CompletionTimeChart