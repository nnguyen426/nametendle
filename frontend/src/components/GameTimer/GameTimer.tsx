import { useElapsedTime } from '../../hooks/useElapsedTime'
import { formatElapsedTime } from '../../utils/formatElapsedTime'
import './GameTimer.css'

interface GameTimerProps {
  startedAt: number
  finishedAt: number | null
}

function GameTimer({ startedAt, finishedAt }: GameTimerProps) {
  const elapsedTime = useElapsedTime(startedAt, finishedAt)

  return (
    <div className="game-timer" role="timer">
      {formatElapsedTime(elapsedTime)}
    </div>
  )
}

export default GameTimer