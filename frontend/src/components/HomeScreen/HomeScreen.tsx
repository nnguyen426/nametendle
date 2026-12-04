import type { GameSettings } from '../../types/game'
import ToggleSwitch from '../ToggleSwitch/ToggleSwitch'
import './HomeScreen.css'

interface HomeScreenProps {
  settings: GameSettings
  challengeAvailable: boolean
  isLoadingChallenge: boolean
  isCheckingSession: boolean
  isStarting: boolean
  errorMessage: string | null
  onRetry?: () => void
  onSettingsChange: (settings: GameSettings) => void
  onStart: () => void
}

function HomeScreen({
  settings,
  challengeAvailable,
  isLoadingChallenge,
  isCheckingSession,
  isStarting,
  errorMessage,
  onRetry,
  onSettingsChange,
  onStart
}: HomeScreenProps) {
  const isHardMode = settings.targetCount === 20

  const startDisabled =
    !challengeAvailable ||
    isCheckingSession ||
    isStarting

  const startLabel = isStarting
    ? 'Starting game...'
    : isCheckingSession
      ? 'Checking game...'
      : isLoadingChallenge
        ? 'Loading challenge...'
        : !challengeAvailable
          ? 'Challenge unavailable'
          : isHardMode
            ? 'Start Hard Mode'
            : 'Start Game'

  return (
    <main className="home-screen">
      <section className="home-introduction">
        <div className="home-icon" aria-hidden="true">
          {Array.from({ length: 10 }, (_, index) => (
            <span
              key={index}
              className={`home-icon-tile ${
                index < 7 ? 'home-icon-tile--filled' : ''
              }`}
            >
              {index < 7 ? '✓' : ''}
            </span>
          ))}
        </div>

        <h2>NameTendle</h2>

        <p className="home-description">
          Name {settings.targetCount} words or phrases that fit
          the daily prompt as quickly as you can.
        </p>

        <p className="home-subtitle">
          A new challenge every day.
        </p>
      </section>

      <section
        className="home-settings"
        aria-labelledby="home-settings-title"
      >
        <h3 id="home-settings-title">
          Game settings
        </h3>

        <ToggleSwitch
          label="Hard Mode"
          description="Name 20 answers instead of 10."
          checked={isHardMode}
          disabled={isStarting}
          onChange={(checked) =>
            onSettingsChange({
              ...settings,
              targetCount: checked ? 20 : 10
            })
          }
        />

        <div
          className="home-settings-divider"
          aria-hidden="true"
        />

        <ToggleSwitch
          label="Hide Timer"
          description="Hide the timer while playing."
          checked={settings.hideTimer}
          disabled={isStarting}
          onChange={(checked) =>
            onSettingsChange({
              ...settings,
              hideTimer: checked
            })
          }
        />

        <div
          className="home-settings-divider"
          aria-hidden="true"
        />

        <ToggleSwitch
          label="Dark Mode"
          description="Use a darker colour theme."
          checked={settings.darkMode}
          disabled={isStarting}
          onChange={(checked) =>
            onSettingsChange({
              ...settings,
              darkMode: checked
            })
          }
        />
      </section>

      <section
        className="home-start"
        aria-label="Start challenge"
      >
        <button
          type="button"
          className="button button--primary button--full-width button--pressable home-start-button"
          disabled={startDisabled}
          onClick={onStart}
        >
          {startLabel}
        </button>

        <p className="home-start-hint" role="status">
          {isStarting
            ? 'Connecting to the server...'
            : isCheckingSession
              ? 'Checking for an existing game...'
              : isLoadingChallenge
                ? 'Retrieving today\'s challenge...'
                : 'Your timer begins when the server starts your game.'}
        </p>

        {errorMessage !== null && (
          <p className="home-start-error" role="alert">
            {errorMessage}
          </p>
        )}

        {onRetry && (
          <button
            type="button"
            className="button button--secondary button--full-width home-retry-button"
            onClick={onRetry}
          >
            Try again
          </button>
        )}
      </section>
    </main>
  )
}

export default HomeScreen