import { useEffect, useState } from 'react'

export function useDailyCountdown(
  scheduledDate: string
) {
  const [year, month, day] =
    scheduledDate.split('-').map(Number)

  const nextChallengeAt = new Date(
    year,
    month - 1,
    day + 1,
    0,
    0,
    0,
    0
  ).getTime()

  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    function updateNow() {
      setNow(Date.now())
    }

    const intervalId = window.setInterval(
      updateNow,
      1000
    )

    window.addEventListener('focus', updateNow)

    document.addEventListener(
      'visibilitychange',
      updateNow
    )

    return () => {
      window.clearInterval(intervalId)

      window.removeEventListener(
        'focus',
        updateNow
      )

      document.removeEventListener(
        'visibilitychange',
        updateNow
      )
    }
  }, [])

  const remainingMs = Math.max(
    0,
    nextChallengeAt - now
  )

  return {
    remainingMs,
    hasRolledOver: remainingMs === 0
  }
}