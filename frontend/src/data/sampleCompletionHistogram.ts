export const sampleCompletionHistograms = {
  normal: {
    bucketSizeMs: 15_000,
    counts: [
      2, 8, 21, 36, 45, 34, 24,
      17, 11, 7, 4, 3, 8
    ]
  },
  hard: {
    bucketSizeMs: 30_000,
    counts: [
      1, 4, 11, 23, 32, 45, 39,
      28, 21, 15, 9, 6, 12
    ]
  }
} as const