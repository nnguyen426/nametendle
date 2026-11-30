import { useEffect, useState } from 'react'

export function useElapsedTime(
  startedAt: number,
  finishedAt: number | null
): number {
  const [elapsedTime, setElapsedTime] = useState(0)

  useEffect(() => {
    if (finishedAt !== null) {
      return
    }

    function updateTime() {
      setElapsedTime(performance.now() - startedAt)

      animationFrameId = requestAnimationFrame(updateTime)
    }

    let animationFrameId = requestAnimationFrame(updateTime)

    return () => {
      cancelAnimationFrame(animationFrameId)
    }
  }, [startedAt, finishedAt])

  return finishedAt !== null
    ? finishedAt - startedAt
    : elapsedTime
}