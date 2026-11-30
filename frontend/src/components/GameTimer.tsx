import { useElapsedTime } from '../hooks/useElapsedTime'
import { formatElapsedTime } from '../utils/formatElapsedTime'
import './GameTimer.css'

function GameTimer() {
  const elapsedTime = useElapsedTime()

  return (
    <div className="game-timer" role="timer">
      {formatElapsedTime(elapsedTime)}
    </div>
  )
}

export default GameTimer