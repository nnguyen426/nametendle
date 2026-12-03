import { useElapsedTime } from '../../hooks/useElapsedTime'
import { formatElapsedTime } from '../../utils/formatElapsedTime'
import './GameTimer.css'

interface GameTimerProps {
  displayStartedAt: number
  finishedElapsedTimeMs: number | null
}

function GameTimer({
  displayStartedAt,
  finishedElapsedTimeMs
}: GameTimerProps) {
  const elapsedTime = useElapsedTime(
    displayStartedAt,
    finishedElapsedTimeMs
  )

  return (
    <div className="game-timer" role="timer">
      {formatElapsedTime(elapsedTime)}
    </div>
  )
}

export default GameTimer