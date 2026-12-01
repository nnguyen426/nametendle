import './GameHeader.css'

interface GameHeaderProps {
  challengeNumber: number
}

function GameHeader({ challengeNumber }: GameHeaderProps) {
  return (
    <header className="game-header">
      <h1>NameTendle</h1>
      <span>Daily #{challengeNumber}</span>
    </header>
  )
}

export default GameHeader