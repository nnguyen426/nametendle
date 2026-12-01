import type { TargetCount } from '../../types/game'
import './GameProgress.css'

interface GameProgressProps {
  correctCount: number
  targetCount: TargetCount
}

function GameProgress({
  correctCount,
  targetCount
}: GameProgressProps) {
  const progress = correctCount / targetCount

  return (
    <section className="game-progress">
      <div className="progress-label">
        <span>Progress</span>
        <span>
          {correctCount} / {targetCount}
        </span>
      </div>

      <div
        className="progress-track"
        role="progressbar"
        aria-label="Game progress"
        aria-valuemin={0}
        aria-valuemax={targetCount}
        aria-valuenow={correctCount}
        aria-valuetext={`${correctCount} of ${targetCount} answers`}
      >
        <div
          className="progress-fill"
          style={{
            transform: `scaleX(${progress})`
          }}
        />
      </div>
    </section>
  )
}

export default GameProgress