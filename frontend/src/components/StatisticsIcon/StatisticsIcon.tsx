interface StatisticsIconProps {
  variant: 'line' | 'bar'
  size?: number
}

function StatisticsIcon({
  variant,
  size = 16
}: StatisticsIconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      style={{ flexShrink: 0 }}
    >
      <path d="M3 3v18h18" />

      {variant === 'line' ? (
        <path d="m7 15 5-5 4 4 5-7" />
      ) : (
        <>
          <path d="M8 17v-4" />
          <path d="M13 17V8" />
          <path d="M18 17V5" />
        </>
      )}
    </svg>
  )
}

export default StatisticsIcon