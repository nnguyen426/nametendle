import { useEffect, useState } from 'react'

export function useElapsedTime(): number {
  const [elapsedTime, setElapsedTime] = useState(0)

  useEffect(() => {
    const startTime = performance.now()
    let animationFrameId: number

    function updateTime() {
      setElapsedTime(performance.now() - startTime)

      animationFrameId = requestAnimationFrame(updateTime)
    }

    animationFrameId = requestAnimationFrame(updateTime)

    return () => {
      cancelAnimationFrame(animationFrameId)
    }
  }, [])

  return elapsedTime
}