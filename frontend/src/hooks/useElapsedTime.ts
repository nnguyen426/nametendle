import { useEffect, useState } from 'react'

export function useElapsedTime(
  displayStartedAt: number,
  finishedElapsedTimeMs: number | null
): number {
  const [elapsedTime, setElapsedTime] = useState(0)

  useEffect(() => {
    if (finishedElapsedTimeMs !== null) {
      return
    }

    function updateTime() {
      setElapsedTime(
        Math.max(
          0,
          performance.now() - displayStartedAt
        )
      )

      animationFrameId = requestAnimationFrame(updateTime)
    }

    let animationFrameId = requestAnimationFrame(updateTime)

    return () => {
      cancelAnimationFrame(animationFrameId)
    }
  }, [displayStartedAt, finishedElapsedTimeMs])

  return finishedElapsedTimeMs ?? elapsedTime
}