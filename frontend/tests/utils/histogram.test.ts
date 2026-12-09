import { describe, expect, it } from 'vitest'
import {
  createCompletionChartBuckets,
  getHistogramBucketIndex
} from '../../src/utils/histogram'

describe('getHistogramBucketIndex', () => {
  it.each([
    [0, 0],
    [14_999, 0],
    [15_000, 1],
    [29_999, 1],
    [30_000, 2],
    [179_999, 11],
    [180_000, 12],
    [600_000, 12]
  ])(
    'places normal completion time %i in bucket %i',
    (elapsedTimeMs, expected) => {
      expect(
        getHistogramBucketIndex(
          elapsedTimeMs,
          15_000,
          13
        )
      ).toBe(expected)
    }
  )

  it.each([
    [0, 0],
    [29_999, 0],
    [30_000, 1],
    [59_999, 1],
    [60_000, 2],
    [359_999, 11],
    [360_000, 12],
    [600_000, 12]
  ])(
    'places hard completion time %i in bucket %i',
    (elapsedTimeMs, expected) => {
      expect(
        getHistogramBucketIndex(
          elapsedTimeMs,
          30_000,
          13
        )
      ).toBe(expected)
    }
  )

  it.each([
    null,
    -1,
    NaN,
    Infinity,
    -Infinity
  ])('rejects invalid elapsed time %s', elapsedTimeMs => {
    expect(
      getHistogramBucketIndex(
        elapsedTimeMs,
        15_000,
        13
      )
    ).toBeNull()
  })

  it.each([
    [0, 13],
    [-1000, 13],
    [1500, 13],
    [NaN, 13],
    [Infinity, 13],
    [15_000, 0],
    [15_000, -1],
    [15_000, 2.5],
    [15_000, Infinity],
    [15_000, Number.MAX_SAFE_INTEGER]
  ])(
    'rejects invalid bucket configuration %s, %s',
    (bucketSizeMs, bucketCount) => {
      expect(
        getHistogramBucketIndex(
          30_000,
          bucketSizeMs,
          bucketCount
        )
      ).toBeNull()
    }
  )
})

describe('createCompletionChartBuckets', () => {
  it('creates normal mode histogram labels', () => {
    const counts = Array<number>(13).fill(0)

    const buckets = createCompletionChartBuckets(
      counts,
      15_000,
      0
    )

    expect(buckets).not.toBeNull()
    expect(buckets).toHaveLength(14)

    expect(buckets?.[0]).toEqual({
      index: 0,
      count: 0,
      label: '00:00–00:15',
      axisLabel: '00:00',
      heightPercentage: 0
    })

    expect(buckets?.[1].label).toBe('00:15–00:30')
    expect(buckets?.[1].axisLabel).toBeNull()

    expect(buckets?.[4].axisLabel).toBe('01:00')
    expect(buckets?.[8].axisLabel).toBe('02:00')

    expect(buckets?.[11].label)
      .toBe('02:45–03:00')

    expect(buckets?.[12]).toEqual({
      index: 12,
      count: 0,
      label: '03:00+',
      axisLabel: '03:00+',
      heightPercentage: 0
    })

    expect(buckets?.[13]).toEqual({
      index: 13,
      count: 0,
      label: 'Unfinished',
      axisLabel: 'DNF',
      heightPercentage: 0
    })
  })

  it('creates hard mode histogram labels', () => {
    const counts = Array<number>(13).fill(0)

    const buckets = createCompletionChartBuckets(
      counts,
      30_000,
      0
    )

    expect(buckets).toHaveLength(14)

    expect(buckets?.[0].label).toBe('00:00–00:30')
    expect(buckets?.[1].label).toBe('00:30–01:00')

    expect(buckets?.[4].axisLabel).toBe('02:00')
    expect(buckets?.[8].axisLabel).toBe('04:00')

    expect(buckets?.[11].label).toBe('05:30–06:00')
    expect(buckets?.[12].label).toBe('06:00+')
    expect(buckets?.[13].axisLabel).toBe('DNF')
  })

  it('scales bar heights relative to the largest count', () => {
    const buckets = createCompletionChartBuckets(
      [0, 5, 10, 20],
      15_000,
      4
    )

    expect(
      buckets?.map(bucket => bucket.heightPercentage)
    ).toEqual([
      0,
      25,
      50,
      100,
      20
    ])
  })

  it('includes unfinished players when calculating bar heights', () => {
    const buckets = createCompletionChartBuckets(
      [5, 10, 20],
      15_000,
      40
    )

    expect(
      buckets?.map(bucket => bucket.heightPercentage)
    ).toEqual([
      12.5,
      25,
      50,
      100
    ])
  })

  it('produces zero-height bars when no statistics exist', () => {
    const buckets = createCompletionChartBuckets(
      Array<number>(13).fill(0),
      15_000,
      0
    )

    expect(buckets).toHaveLength(14)

    expect(
      buckets?.every(bucket =>
        bucket.heightPercentage === 0
      )
    ).toBe(true)
  })

  it('preserves the original counts and bucket indexes', () => {
    const counts = Object.freeze([3, 7, 12])

    const buckets = createCompletionChartBuckets(
      counts,
      15_000,
      5
    )

    expect(
      buckets?.map(bucket => bucket.count)
    ).toEqual([3, 7, 12, 5])

    expect(
      buckets?.map(bucket => bucket.index)
    ).toEqual([0, 1, 2, 3])

    expect(counts).toEqual([3, 7, 12])
  })

  it.each([
    [],
    [-1, 0],
    [1.5, 2],
    [NaN, 2],
    [Infinity, 2],
    [Number.MAX_SAFE_INTEGER + 1]
  ].map(counts => ({ counts })))(
    'rejects invalid histogram counts: $counts',
    ({ counts }) => {
      expect(
        createCompletionChartBuckets(
          counts,
          15_000,
          0
        )
      ).toBeNull()
    }
  )

  it.each([
    -1,
    1.5,
    NaN,
    Infinity,
    Number.MAX_SAFE_INTEGER + 1
  ])('rejects invalid unfinished count %s', unfinishedCount => {
    expect(
      createCompletionChartBuckets(
        [1, 2, 3],
        15_000,
        unfinishedCount
      )
    ).toBeNull()
  })

  it.each([
    0,
    -1000,
    1500,
    NaN,
    Infinity
  ])('rejects invalid bucket size %s', bucketSizeMs => {
    expect(
      createCompletionChartBuckets(
        [1, 2, 3],
        bucketSizeMs,
        0
      )
    ).toBeNull()
  })
})