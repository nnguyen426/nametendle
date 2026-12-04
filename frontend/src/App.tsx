import { useLayoutEffect, useRef, useState } from 'react'
import type { GameSettings } from './types/game'
import type { StartGameResponse } from './types/api'
import { startGame } from './api/nameTendleApi'
import { ApiError } from './api/ApiError'
import { useDailyChallenge } from './hooks/useDailyChallenge'
import {
  loadGameSettings,
  saveGameSettings
} from './storage/gameSettingsStorage'
import GameHeader from './components/GameHeader/GameHeader'
import HomeScreen from './components/HomeScreen/HomeScreen'
import GameScreen from './components/GameScreen/GameScreen'
import './App.css'

interface GameSession {
  readonly settings: GameSettings
  readonly response: StartGameResponse
  readonly displayStartedAt: number
}

function App() {
  const [settings, setSettings] =
    useState<GameSettings>(loadGameSettings)

  const [session, setSession] =
    useState<GameSession | null>(null)

  const {
    state: challengeState,
    reload: reloadChallenge
  } = useDailyChallenge()

  const [isStarting, setIsStarting] = useState(false)

  const [startError, setStartError] =
    useState<string | null>(null)

  const startInProgressRef = useRef(false)

  useLayoutEffect(() => {
    document.documentElement.dataset.theme =
      settings.darkMode ? 'dark' : 'light'
  }, [settings.darkMode])

  function handleSettingsChange(
    nextSettings: GameSettings
  ) {
    setSettings(nextSettings)
    saveGameSettings(nextSettings)
  }

  async function handleStart() {
    if (
      session !== null ||
      challengeState.status !== 'ready' ||
      startInProgressRef.current
    ) {
      return
    }

    startInProgressRef.current = true

    const selectedSettings = { ...settings }

    setIsStarting(true)
    setStartError(null)

    try {
      const response = await startGame({
        challengeNumber: challengeState.challenge.number,
        targetCount: selectedSettings.targetCount
      })

      setSession({
        settings: selectedSettings,
        response,
        displayStartedAt: performance.now()
      })
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.status === 409
      ) {
        setStartError(
          'The daily challenge is no longer available. ' +
          'Please check the updated challenge and try again.'
        )

        reloadChallenge()
      } else {
        setStartError(
          'Unable to start the game. Please try again.'
        )
      }
    } finally {
      startInProgressRef.current = false
      setIsStarting(false)
    }
  }

  const challengeNumber =
    session?.response.challengeNumber ??
    (challengeState.status === 'ready'
      ? challengeState.challenge.number
      : null)

  const errorMessage =
    challengeState.status === 'error'
      ? challengeState.message
      : startError

  return (
    <div className="app-shell">
      <GameHeader challengeNumber={challengeNumber} />

      {session === null ? (
        <HomeScreen
          settings={settings}
          challengeAvailable={challengeState.status === 'ready'}
          isLoadingChallenge={challengeState.status === 'loading'}
          isStarting={isStarting}
          errorMessage={errorMessage}
          onRetry={
            challengeState.status === 'error'
              ? () => {
                  setStartError(null)
                  reloadChallenge()
                }
              : undefined
          }
          onSettingsChange={handleSettingsChange}
          onStart={() => void handleStart()}
        />
      ) : (
        <GameScreen
          key={session.response.sessionKey}
          sessionKey={session.response.sessionKey}
          challenge={{
            number: session.response.challengeNumber,
            prompt: session.response.prompt
          }}
          targetCount={session.response.targetCount}
          hideTimer={session.settings.hideTimer}
          startedAt={session.displayStartedAt}
        />
      )}
    </div>
  )
}

export default App