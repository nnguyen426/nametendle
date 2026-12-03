const percentageFormatter = new Intl.NumberFormat('en', {
  style: 'percent',
  maximumFractionDigits: 2
})

export function formatPopularity(
  percentage: number | null,
  count: number
): string {
  if (percentage === null) {
    return '—'
  }

  if (percentage === 0 && count > 0) {
    return '<0.01%'
  }

  return percentageFormatter.format(percentage / 100)
}