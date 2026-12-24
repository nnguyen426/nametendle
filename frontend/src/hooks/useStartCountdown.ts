import { useEffect, useState } from 'react'

function getSecondsRemaining(startedAt: number): number {
  return Math.max(
    0,
    Math.ceil(
      (startedAt - performance.now()) / 1000
    )
  )
}

export function useStartCountdown(
  startedAt: number
): number {
  const [secondsRemaining, setSecondsRemaining] =
    useState(() => getSecondsRemaining(startedAt))

  useEffect(() => {
    let animationFrameId: number

    function updateCountdown() {
      const remaining = getSecondsRemaining(startedAt)

      setSecondsRemaining(remaining)

      if (remaining > 0) {
        animationFrameId =
          requestAnimationFrame(updateCountdown)
      }
    }

    animationFrameId =
      requestAnimationFrame(updateCountdown)

    return () => {
      cancelAnimationFrame(animationFrameId)
    }
  }, [startedAt])

  return secondsRemaining
}