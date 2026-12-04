import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState
} from 'react'
import type { GameSettings } from './types/game'
import type {
  StartGameResponse,
  SessionProgressResponse
} from './types/api'
import { startGame } from './api/nameTendleApi'
import { ApiError } from './api/ApiError'
import { useDailyChallenge } from './hooks/useDailyChallenge'
import { useSessionRecovery } from './hooks/useSessionRecovery'
import {
  loadGameSettings,
  saveGameSettings
} from './storage/gameSettingsStorage'
import {
  recordGameProgress,
  refreshGameHistory
} from './storage/gameHistoryStorage'
import GameHeader from './components/GameHeader/GameHeader'
import HomeScreen from './components/HomeScreen/HomeScreen'
import GameScreen from './components/GameScreen/GameScreen'
import './App.css'

interface GameSession {
  readonly settings: GameSettings
  readonly response: StartGameResponse
  readonly displayStartedAt: number
  readonly initialProgress: SessionProgressResponse | null
}

function App() {
  const [settings, setSettings] =
    useState<GameSettings>(loadGameSettings)

  const [startedSession, setStartedSession] =
    useState<GameSession | null>(null)

  const {
    state: challengeState,
    reload: reloadChallenge
  } = useDailyChallenge()

  const {
    state: recoveryState,
    reload: reloadSession
  } = useSessionRecovery()

  const [isStarting, setIsStarting] = useState(false)

  const [startError, setStartError] =
    useState<string | null>(null)

  const startInProgressRef = useRef(false)

  const restoredSession: GameSession | null =
    recoveryState.status === 'ready' &&
    challengeState.status === 'ready' &&
    recoveryState.session.challengeNumber ===
      challengeState.challenge.number
      ? {
          settings: {
            ...settings,
            targetCount: recoveryState.session.targetCount
          },
          response: recoveryState.session,
          displayStartedAt: recoveryState.displayStartedAt,
          initialProgress: recoveryState.session
        }
      : null

  const session = startedSession ?? restoredSession

  const isCheckingSession =
    recoveryState.status === 'loading'

  const canStartGame =
    session === null &&
    challengeState.status === 'ready' &&
    (
      recoveryState.status === 'none' ||
      recoveryState.status === 'ready'
    )

  useLayoutEffect(() => {
    document.documentElement.dataset.theme =
      settings.darkMode ? 'dark' : 'light'
  }, [settings.darkMode])

  useEffect(() => {
    if (challengeState.status === 'ready') {
      void refreshGameHistory(
        challengeState.challenge.scheduledDate
      )
    }
  }, [challengeState])

  function handleSettingsChange(
    nextSettings: GameSettings
  ) {
    setSettings(nextSettings)
    saveGameSettings(nextSettings)
  }

  function handleRetry() {
    setStartError(null)

    if (challengeState.status === 'error') {
      reloadChallenge()
    }

    if (recoveryState.status === 'error') {
      reloadSession()
    }
  }

  async function handleStart() {
    if (
      !canStartGame ||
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
      const request = {
        challengeNumber: challengeState.challenge.number,
        targetCount: selectedSettings.targetCount
      }

      const createSession = () =>
        startGame(
          request,
          AbortSignal.timeout(30_000)
        )

      const response = navigator.locks
        ? await navigator.locks.request(
            'nametendle:start-game',
            createSession
          )
        : await createSession()

      void recordGameProgress(response)

      setStartedSession({
        settings: selectedSettings,
        response,
        displayStartedAt: performance.now(),
        initialProgress: null
      })
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.status === 409
      ) {
        setStartError(
          'Unable to start a new game. ' +
          'Checking your current challenge and existing game.'
        )

        reloadChallenge()
        reloadSession()
      } else {
        setStartError(
          'Unable to confirm that the game started. ' +
          'Please try again if no game is restored.'
        )

        reloadSession()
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
    recoveryState.status === 'error'
      ? recoveryState.message
      : challengeState.status === 'error'
        ? challengeState.message
        : startError

  const canRetry =
    challengeState.status === 'error' ||
    recoveryState.status === 'error'

  return (
    <div className="app-shell">
      <GameHeader challengeNumber={challengeNumber} />

      {session === null ? (
        <HomeScreen
          settings={settings}
          challengeAvailable={canStartGame}
          isLoadingChallenge={
            challengeState.status === 'loading'
          }
          isCheckingSession={isCheckingSession}
          isStarting={isStarting}
          errorMessage={errorMessage}
          onRetry={canRetry ? handleRetry : undefined}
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
          initialProgress={session.initialProgress}
          historySession={session.response}
        />
      )}
    </div>
  )
}

export default App