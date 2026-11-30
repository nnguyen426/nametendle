import { formatElapsedTime } from '../../utils/formatElapsedTime'
import './CompletionTimeChart.css'

interface CompletionTimeChartProps {
  counts: readonly number[]
  bucketSizeMs: number
  elapsedTimeMs: number | null
  isPreview?: boolean
}

function formatBucketTime(milliseconds: number): string {
  return formatElapsedTime(milliseconds).slice(0, -3)
}

function CompletionTimeChart({
  counts,
  bucketSizeMs,
  elapsedTimeMs,
  isPreview = false
}: CompletionTimeChartProps) {
  if (counts.length === 0) {
    return null
  }

  const maxCount = Math.max(1, ...counts)
  const lastBucketIndex = counts.length - 1

  const playerBucketIndex =
    elapsedTimeMs === null
      ? null
      : Math.min(
          Math.floor(elapsedTimeMs / bucketSizeMs),
          lastBucketIndex
        )

  const labelIndexes = [
    0,
    Math.round(lastBucketIndex / 3),
    Math.round((lastBucketIndex * 2) / 3),
    lastBucketIndex
  ]

  function getBucketLabel(index: number): string {
    const lowerBound = index * bucketSizeMs
    const upperBound = lowerBound + bucketSizeMs

    if (index === lastBucketIndex) {
      return `${formatBucketTime(lowerBound)}+`
    }

    return (
      `${formatBucketTime(lowerBound)}–` +
      formatBucketTime(upperBound)
    )
  }

  const chartDescription = counts
    .map((count, index) =>
      `${getBucketLabel(index)}: ${count} players`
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
        {counts.map((count, index) => {
          const isPlayerBucket = index === playerBucketIndex
          const heightPercentage = (count / maxCount) * 100

          return (
            <div
              className="completion-chart-column"
              key={index}
              title={`${getBucketLabel(index)}: ${count} players`}
            >
              <div
                className={`completion-chart-bar ${
                  isPlayerBucket
                    ? 'completion-chart-bar--highlighted'
                    : ''
                }`}
                style={{ height: `${heightPercentage}%` }}
              >
                {isPlayerBucket && (
                  <span className="completion-chart-player-marker">
                    You
                  </span>
                )}
              </div>

              {labelIndexes.includes(index) && (
                <span className="completion-chart-axis-label">
                  {formatBucketTime(index * bucketSizeMs)}
                  {index === lastBucketIndex ? '+' : ''}
                </span>
              )}
            </div>
          )
        })}
      </div>

      {playerBucketIndex !== null ? (
        <div className="completion-chart-legend">
          <span
            className="completion-chart-legend-marker"
            aria-hidden="true"
          />

          <span>
            Your interval: {getBucketLabel(playerBucketIndex)}
          </span>
        </div>
      ) : (
        <p className="completion-chart-note">
          Only completed games are included in the comparison.
        </p>
      )}
    </figure>
  )
}

export default CompletionTimeChart