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
import {
  startGame,
  waitForServerReady
} from './api/nameTendleApi'
import { ApiError } from './api/ApiError'
import { REQUEST_TIMEOUT_MS } from './api/apiConfig'
import { useDailyChallenge } from './hooks/useDailyChallenge'
import { useLocalDate } from './hooks/useLocalDate'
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
import SiteFooter from './components/SiteFooter/SiteFooter'
import {
  estimateScheduledDisplayStartedAt
} from './utils/estimateScheduledDisplayStartedAt'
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

  const localDate = useLocalDate()

  const previousLocalDateRef = useRef(localDate)

  const restoredSession: GameSession | null =
    recoveryState.status === 'ready' &&
    challengeState.status === 'ready' &&
    (
      recoveryState.session.challengeNumber ===
        challengeState.challenge.number ||
      (
        recoveryState.session.sessionStatus === 'active' &&
        recoveryState.session.scheduledDate <
          challengeState.challenge.scheduledDate
      )
    )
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
    void refreshGameHistory(localDate)
  }, [localDate])

  const hasSession = session !== null

  useEffect(() => {
    if (
      previousLocalDateRef.current === localDate ||
      hasSession ||
      isStarting
    ) {
      return
    }

    previousLocalDateRef.current = localDate

    reloadChallenge()
    reloadSession()
  }, [
    localDate,
    hasSession,
    isStarting,
    reloadChallenge,
    reloadSession
  ])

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

  function handleNextChallenge() {
    previousLocalDateRef.current = localDate

    setStartedSession(null)
    setStartError(null)

    reloadChallenge()
    reloadSession()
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

      const createSession = async () => {
      try {
        await waitForServerReady(
          AbortSignal.timeout(REQUEST_TIMEOUT_MS)
        )
      } catch {
        // Server warmup is optional. Continue with session
        // creation if the health check is blocked or fails.
      }

      const requestStartedAt = performance.now()

        const response = await startGame(
          request,
          AbortSignal.timeout(REQUEST_TIMEOUT_MS)
        )

        const responseReceivedAt = performance.now()

        return {
          response,
          displayStartedAt: estimateScheduledDisplayStartedAt(
            response,
            requestStartedAt,
            responseReceivedAt
          )
        }
      }

      const { response, displayStartedAt } =
        navigator.locks
          ? await navigator.locks.request(
              'nametendle:start-game',
              createSession
            )
          : await createSession()

      void recordGameProgress(response)

      setStartedSession({
        settings: selectedSettings,
        response,
        displayStartedAt,
        initialProgress: null
      })
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.status === 429
      ) {
        setStartError(
          'Too many attempts to start a game. ' +
          'Please wait a moment and try again.'
        )

        return
      }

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

  const scheduledDate =
    session?.response.scheduledDate ??
    (challengeState.status === 'ready'
      ? challengeState.challenge.scheduledDate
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
      <GameHeader
        challengeNumber={challengeNumber}
        scheduledDate={scheduledDate}
      />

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
          expiresAt={session.response.expiresAt}
          initialProgress={session.initialProgress}
          historySession={session.response}
          nextChallengeAvailable={
            localDate > session.response.scheduledDate
          }
          onNextChallenge={handleNextChallenge}
        />
      )}

      <SiteFooter />
    </div>
  )
}

export default App