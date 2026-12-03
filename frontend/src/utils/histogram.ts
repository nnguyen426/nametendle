import { formatElapsedTime } from './formatElapsedTime'

interface CompletionChartBucket {
  readonly index: number
  readonly count: number
  readonly label: string
  readonly axisLabel: string | null
  readonly heightPercentage: number
}

function isValidBucketConfiguration(
  bucketSizeMs: number,
  bucketCount: number
): boolean {
  return (
    Number.isSafeInteger(bucketSizeMs) &&
    bucketSizeMs > 0 &&
    bucketSizeMs % 1000 === 0 &&
    Number.isSafeInteger(bucketCount) &&
    bucketCount > 0 &&
    Number.isSafeInteger(bucketSizeMs * bucketCount)
  )
}

export function getHistogramBucketIndex(
  elapsedTimeMs: number | null,
  bucketSizeMs: number,
  bucketCount: number
): number | null {
  if (
    elapsedTimeMs === null ||
    !Number.isFinite(elapsedTimeMs) ||
    elapsedTimeMs < 0 ||
    !isValidBucketConfiguration(bucketSizeMs, bucketCount)
  ) {
    return null
  }

  return Math.min(
    Math.floor(elapsedTimeMs / bucketSizeMs),
    bucketCount - 1
  )
}

function formatBucketTime(milliseconds: number): string {
  return formatElapsedTime(milliseconds).slice(0, -3)
}

export function createCompletionChartBuckets(
  counts: readonly number[],
  bucketSizeMs: number,
  unfinishedCount: number
): readonly CompletionChartBucket[] | null {
  if (
    !isValidBucketConfiguration(bucketSizeMs, counts.length) ||
    counts.some(
      count => !Number.isSafeInteger(count) || count < 0
    ) ||
    !Number.isSafeInteger(unfinishedCount) ||
    unfinishedCount < 0
  ) {
    return null
  }

  const maxCount = counts.reduce(
    (maximum, count) => Math.max(maximum, count),
    Math.max(1, unfinishedCount)
  )

  const lastBucketIndex = counts.length - 1

  const labelIndexes = new Set([
    0,
    Math.round(lastBucketIndex / 3),
    Math.round((lastBucketIndex * 2) / 3),
    lastBucketIndex
  ])

  const timeBuckets = counts.map((count, index) => {
    const lowerBound = index * bucketSizeMs
    const upperBound = lowerBound + bucketSizeMs
    const isOverflow = index === lastBucketIndex

    const lowerLabel = formatBucketTime(lowerBound)

    const label = isOverflow
      ? `${lowerLabel}+`
      : `${lowerLabel}–${formatBucketTime(upperBound)}`

    const axisLabel = labelIndexes.has(index)
      ? `${lowerLabel}${isOverflow ? '+' : ''}`
      : null

    return {
      index,
      count,
      label,
      axisLabel,
      heightPercentage: (count / maxCount) * 100
    }
  })

  const unfinishedBucket: CompletionChartBucket = {
    index: counts.length,
    count: unfinishedCount,
    label: 'Unfinished',
    axisLabel: 'DNF',
    heightPercentage:
      (unfinishedCount / maxCount) * 100
  }

  return [...timeBuckets, unfinishedBucket]
}