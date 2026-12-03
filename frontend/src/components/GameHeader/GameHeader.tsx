import './GameHeader.css'

interface GameHeaderProps {
  challengeNumber: number | null
}

function GameHeader({ challengeNumber }: GameHeaderProps) {
  return (
    <header className="game-header">
      <h1>NameTendle</h1>

      <span>
        {challengeNumber === null
          ? 'Daily —'
          : `Daily #${challengeNumber}`}
      </span>
    </header>
  )
}

export default GameHeader