import { useDailyCountdown } from '../../hooks/useDailyCountdown'
import { formatCountdown } from '../../utils/formatCountdown'
import './GameHeader.css'

interface GameHeaderProps {
  challengeNumber: number | null
  scheduledDate: string | null
}

function DailyCountdown({
  scheduledDate
}: {
  scheduledDate: string
}) {
  const {
    remainingMs,
    hasRolledOver
  } = useDailyCountdown(scheduledDate)

  return (
    <span
      className="game-header-countdown"
      role="timer"
    >
      {hasRolledOver
        ? 'Next challenge available'
        : `Next in ${formatCountdown(remainingMs)}`}
    </span>
  )
}

function GameHeader({
  challengeNumber,
  scheduledDate
}: GameHeaderProps) {
  return (
    <header className="game-header">
      <h1>NameTendle</h1>

      <div className="game-header-daily">
        <span>
          {challengeNumber === null
            ? 'Daily —'
            : `Daily #${challengeNumber}`}
        </span>

        {scheduledDate !== null && (
          <DailyCountdown
            key={scheduledDate}
            scheduledDate={scheduledDate}
          />
        )}
      </div>
    </header>
  )
}

export default GameHeader