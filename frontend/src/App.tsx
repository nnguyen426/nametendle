import { useLayoutEffect, useState } from 'react'
import type { GameSettings } from './types/game'
import { sampleChallenge } from './data/sampleChallenge'
import GameHeader from './components/GameHeader/GameHeader'
import HomeScreen from './components/HomeScreen/HomeScreen'
import GameScreen from './components/GameScreen/GameScreen'
import './App.css'

interface GameSession {
  settings: GameSettings
  startedAt: number
}

const DEFAULT_SETTINGS: GameSettings = {
  targetCount: 10,
  hideTimer: false,
  darkMode: false
}

function App() {
  const [settings, setSettings] =
    useState<GameSettings>(DEFAULT_SETTINGS)

  const [session, setSession] =
    useState<GameSession | null>(null)

  useLayoutEffect(() => {
    document.documentElement.dataset.theme =
      settings.darkMode ? 'dark' : 'light'
  }, [settings.darkMode])

  function handleStart() {
    setSession({
      settings: { ...settings },
      startedAt: performance.now()
    })
  }

  return (
    <div className="app-shell">
      <GameHeader challengeNumber={sampleChallenge.number} />

      {session === null ? (
        <HomeScreen
          settings={settings}
          onSettingsChange={setSettings}
          onStart={handleStart}
        />
      ) : (
        <GameScreen
          challenge={sampleChallenge}
          targetCount={session.settings.targetCount}
          hideTimer={session.settings.hideTimer}
          startedAt={session.startedAt}
        />
      )}
    </div>
  )
}

export default App