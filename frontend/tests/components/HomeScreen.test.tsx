import type { ComponentProps } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { GameSettings } from '../../src/types/game'
import HomeScreen from '../../src/components/HomeScreen/HomeScreen'

type Props = ComponentProps<typeof HomeScreen>

const DEFAULT_SETTINGS: GameSettings = {
  targetCount: 10,
  hideTimer: false,
  darkMode: false
}

function renderHome(overrides: Partial<Props> = {}) {
  const props: Props = {
    settings: { ...DEFAULT_SETTINGS },
    challengeAvailable: true,
    isLoadingChallenge: false,
    isCheckingSession: false,
    isStarting: false,
    errorMessage: null,
    onSettingsChange: vi.fn(),
    onStart: vi.fn(),
    ...overrides
  }

  return {
    ...render(<HomeScreen {...props} />),
    ...props
  }
}

describe('HomeScreen', () => {
  it('displays the normal mode introduction and settings', () => {
    renderHome()

    expect(
      screen.getByText(/Name 10 words or phrases/)
    ).toBeInTheDocument()

    expect(
      screen.getByRole('button', { name: 'Start Game' })
    ).toBeEnabled()

    expect(
      screen.getByRole('switch', { name: 'Hard Mode' })
    ).not.toBeChecked()

    expect(
      screen.getByRole('switch', { name: 'Hide Timer' })
    ).not.toBeChecked()

    expect(
      screen.getByRole('switch', { name: 'Dark Mode' })
    ).not.toBeChecked()
  })

  it('displays previously selected hard mode settings', () => {
    renderHome({
      settings: {
        targetCount: 20,
        hideTimer: true,
        darkMode: true
      }
    })

    expect(
      screen.getByText(/Name 20 words or phrases/)
    ).toBeInTheDocument()

    expect(
      screen.getByRole('button', {
        name: 'Start Hard Mode'
      })
    ).toBeEnabled()

    expect(
      screen.getByRole('switch', { name: 'Hard Mode' })
    ).toBeChecked()

    expect(
      screen.getByRole('switch', { name: 'Hide Timer' })
    ).toBeChecked()

    expect(
      screen.getByRole('switch', { name: 'Dark Mode' })
    ).toBeChecked()
  })

  it('enables hard mode without changing other settings', async () => {
    const user = userEvent.setup()

    const settings: GameSettings = {
      targetCount: 10,
      hideTimer: true,
      darkMode: true
    }

    const { onSettingsChange } = renderHome({
      settings
    })

    await user.click(
      screen.getByRole('switch', { name: 'Hard Mode' })
    )

    expect(onSettingsChange).toHaveBeenCalledWith({
      ...settings,
      targetCount: 20
    })
  })

  it('switches hard mode back to normal mode', async () => {
    const user = userEvent.setup()

    const { onSettingsChange } = renderHome({
      settings: {
        ...DEFAULT_SETTINGS,
        targetCount: 20
      }
    })

    await user.click(
      screen.getByRole('switch', { name: 'Hard Mode' })
    )

    expect(onSettingsChange).toHaveBeenCalledWith(
      DEFAULT_SETTINGS
    )
  })

  it('updates the hide timer setting independently', async () => {
    const user = userEvent.setup()

    const settings: GameSettings = {
      targetCount: 20,
      hideTimer: false,
      darkMode: true
    }

    const { onSettingsChange } = renderHome({
      settings
    })

    await user.click(
      screen.getByRole('switch', { name: 'Hide Timer' })
    )

    expect(onSettingsChange).toHaveBeenCalledWith({
      ...settings,
      hideTimer: true
    })
  })

  it('updates dark mode independently', async () => {
    const user = userEvent.setup()

    const settings: GameSettings = {
      targetCount: 20,
      hideTimer: true,
      darkMode: false
    }

    const { onSettingsChange } = renderHome({
      settings
    })

    await user.click(
      screen.getByRole('switch', { name: 'Dark Mode' })
    )

    expect(onSettingsChange).toHaveBeenCalledWith({
      ...settings,
      darkMode: true
    })
  })

  it('calls the start handler when starting a game', async () => {
    const user = userEvent.setup()
    const { onStart } = renderHome()

    await user.click(
      screen.getByRole('button', { name: 'Start Game' })
    )

    expect(onStart).toHaveBeenCalledOnce()
  })

  it.each([
    {
      label: 'Loading challenge...',
      overrides: {
        challengeAvailable: false,
        isLoadingChallenge: true
      }
    },
    {
      label: 'Challenge unavailable',
      overrides: {
        challengeAvailable: false
      }
    },
    {
      label: 'Checking game...',
      overrides: {
        isCheckingSession: true
      }
    },
    {
      label: 'Starting game...',
      overrides: {
        isStarting: true
      }
    }
  ])(
    'prevents starting when displaying "$label"',
    async ({ label, overrides }) => {
      const user = userEvent.setup()
      const { onStart } = renderHome(overrides)

      const button = screen.getByRole('button', {
        name: label
      })

      expect(button).toBeDisabled()

      await user.click(button)

      expect(onStart).not.toHaveBeenCalled()
    }
  )

  it('disables all settings while starting a game', () => {
    renderHome({
      isStarting: true
    })

    const switches = screen.getAllByRole('switch')

    expect(switches).toHaveLength(3)

    switches.forEach(toggle => {
      expect(toggle).toBeDisabled()
    })
  })

  it('displays an error and supports retrying', async () => {
    const user = userEvent.setup()
    const onRetry = vi.fn()

    renderHome({
      challengeAvailable: false,
      errorMessage: 'Unable to retrieve today’s challenge.',
      onRetry
    })

    expect(
      screen.getByRole('alert')
    ).toHaveTextContent(
      'Unable to retrieve today’s challenge.'
    )

    await user.click(
      screen.getByRole('button', { name: 'Try again' })
    )

    expect(onRetry).toHaveBeenCalledOnce()
  })

  it('does not display errors or retry controls by default', () => {
    renderHome()

    expect(
      screen.queryByRole('alert')
    ).not.toBeInTheDocument()

    expect(
      screen.queryByRole('button', { name: 'Try again' })
    ).not.toBeInTheDocument()
  })
})