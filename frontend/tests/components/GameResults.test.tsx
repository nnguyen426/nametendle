import type { ComponentProps } from 'react'
import {
  act,
  fireEvent,
  render,
  screen,
  within
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest'
import {
  recordGameProgress,
  refreshGameHistory
} from '../../src/storage/gameHistoryStorage'

import {
  createSessionResponse
} from '../fixtures/sessionFixtures'
import GameResults from '../../src/components/GameResults/GameResults'
import type Modal from '../../src/components/Modal/Modal'
import { copyToClipboard } from '../../src/utils/copyToClipboard'
import {
  createGameResult,
  createStatistics
} from '../fixtures/statisticsFixtures'

type Props = ComponentProps<typeof GameResults>
type ModalProps = ComponentProps<typeof Modal>

vi.mock(
  '../../src/components/Modal/Modal',
  () => ({
    default: function MockModal({
      isOpen,
      title,
      children,
      onClose
    }: ModalProps) {
      if (!isOpen) {
        return null
      }

      return (
        <section
          role="dialog"
          aria-label={title}
        >
          <h2>{title}</h2>

          <button
            type="button"
            aria-label="Close dialog"
            onClick={onClose}
          >
            Close
          </button>

          {children}
        </section>
      )
    }
  })
)

vi.mock(
  '../../src/utils/copyToClipboard',
  () => ({
    copyToClipboard: vi.fn()
  })
)

const copyMock = vi.mocked(copyToClipboard)

function renderResults(
  overrides: Partial<Props> = {}
) {
  const props: Props = {
    isOpen: true,
    result: createGameResult(),
    prompt: 'Musical Instruments',
    statisticsState: {
      status: 'ready',
      statistics: createStatistics()
    },
    onRetryStatistics: vi.fn(),
    onClose: vi.fn(),
    onAfterClose: vi.fn(),
    ...overrides
  }

  return {
    ...render(<GameResults {...props} />),
    ...props
  }
}

describe('GameResults', () => {
  beforeEach(() => {
    copyMock.mockReset()
    copyMock.mockResolvedValue(undefined)
  })

  it('displays the results of a completed normal mode game', () => {
    renderResults()

    expect(
      screen.getByRole('heading', {
        name: 'Great job!'
      })
    ).toBeInTheDocument()

    expect(
      screen.getByText(
        "You've completed today's NameTendle!"
      )
    ).toBeInTheDocument()

    expect(
      screen.getByText('Normal Mode')
    ).toBeInTheDocument()

    expect(
      screen.getByText('Completion time')
    ).toBeInTheDocument()

    expect(
      screen.getByText('00:30.00')
    ).toBeInTheDocument()

    expect(
      screen.getByText('10 completed · 2 unfinished')
    ).toBeInTheDocument()

    expect(
      screen.getByText('Completion rate: 83.3%')
    ).toBeInTheDocument()

    expect(
      screen.queryByRole('group', {
        name: 'Comparison difficulty'
      })
    ).not.toBeInTheDocument()
  })

  it('displays the results of an unfinished normal mode game', () => {
    const original = createGameResult()

    renderResults({
      result: createGameResult({
        status: 'gave-up',
        acceptedAnswers: original.acceptedAnswers.slice(0, 4),
        elapsedTimeMs: 20_000,
        normalCompletionTimeMs: null
      })
    })

    expect(
      screen.getByRole('heading', {
        name: 'Nice try!'
      })
    ).toBeInTheDocument()

    expect(
      screen.getByText('You found 4 out of 10 answers.')
    ).toBeInTheDocument()

    expect(
      screen.getByText('Time played')
    ).toBeInTheDocument()

    expect(
      screen.getByText('00:20.00')
    ).toBeInTheDocument()

    expect(
      screen.getByText('Your outcome: Unfinished')
    ).toBeInTheDocument()
  })

  it('defaults to hard mode statistics and supports switching difficulty', async () => {
    const user = userEvent.setup()

    renderResults({
      result: createGameResult({
        targetCount: 20
      })
    })

    const normalButton = screen.getByRole(
      'button',
      { name: 'Normal (10)' }
    )

    const hardButton = screen.getByRole(
      'button',
      { name: 'Hard (20)' }
    )

    expect(hardButton).toHaveAttribute(
      'aria-pressed',
      'true'
    )

    expect(normalButton).toHaveAttribute(
      'aria-pressed',
      'false'
    )

    expect(
      screen.getByText('Your hard mode time')
    ).toBeInTheDocument()

    expect(
      screen.getByText('Your interval: 01:00–01:30')
    ).toBeInTheDocument()

    expect(
      screen.getByText('4 completed · 1 unfinished')
    ).toBeInTheDocument()

    await user.click(normalButton)

    expect(normalButton).toHaveAttribute(
      'aria-pressed',
      'true'
    )

    expect(hardButton).toHaveAttribute(
      'aria-pressed',
      'false'
    )

    expect(
      screen.getByText('Your normal mode time')
    ).toBeInTheDocument()

    expect(
      screen.getByText('00:30.00')
    ).toBeInTheDocument()

    expect(
      screen.getByText('Your interval: 00:30–00:45')
    ).toBeInTheDocument()

    expect(
      screen.getByText('10 completed · 2 unfinished')
    ).toBeInTheDocument()

    await user.click(hardButton)

    expect(
      screen.getByText('Your hard mode time')
    ).toBeInTheDocument()

    expect(
      screen.getByText('4 completed · 1 unfinished')
    ).toBeInTheDocument()
  })

  it('displays the normal milestone for an unfinished hard mode game', async () => {
    const user = userEvent.setup()

    const original = createGameResult({
      targetCount: 20
    })

    renderResults({
      result: createGameResult({
        targetCount: 20,
        status: 'gave-up',
        acceptedAnswers: original.acceptedAnswers.slice(0, 12),
        elapsedTimeMs: 45_000,
        hardCompletionTimeMs: null
      })
    })

    expect(
      screen.getByText('You found 12 out of 20 answers.')
    ).toBeInTheDocument()

    expect(
      screen.getByText('Not completed')
    ).toBeInTheDocument()

    expect(
      screen.getByText('Your outcome: Unfinished')
    ).toBeInTheDocument()

    await user.click(
      screen.getByRole('button', {
        name: 'Normal (10)'
      })
    )

    expect(
      screen.getByText('00:30.00')
    ).toBeInTheDocument()

    expect(
      screen.getByText('Your interval: 00:30–00:45')
    ).toBeInTheDocument()

    expect(
      screen.queryByText('Not completed')
    ).not.toBeInTheDocument()
  })

  it('disables detailed statistics while statistics are loading', () => {
    renderResults({
      statisticsState: {
        status: 'loading'
      }
    })

    expect(
      screen.getByRole('status')
    ).toHaveTextContent('Loading statistics...')

    expect(
      screen.getByRole('button', {
        name: 'Compare Your Results'
      })
    ).toBeDisabled()

    expect(
      screen.getByRole('button', {
        name: 'Share Results'
      })
    ).toBeEnabled()
  })

  it('displays retryable statistics errors', async () => {
    const user = userEvent.setup()

    const { onRetryStatistics } = renderResults({
      statisticsState: {
        status: 'error',
        message: 'Unable to load statistics. Please try again.',
        canRetry: true
      }
    })

    expect(
      screen.getByRole('alert')
    ).toHaveTextContent(
      'Unable to load statistics. Please try again.'
    )

    expect(
      screen.getByRole('button', {
        name: 'Compare Your Results'
      })
    ).toBeDisabled()

    await user.click(
      screen.getByRole('button', {
        name: 'Retry Statistics'
      })
    )

    expect(onRetryStatistics).toHaveBeenCalledOnce()
  })

  it('does not offer retries when statistics are permanently unavailable', () => {
    renderResults({
      statisticsState: {
        status: 'error',
        message: 'Statistics are no longer available for this session.',
        canRetry: false
      }
    })

    expect(
      screen.getByRole('alert')
    ).toHaveTextContent(
      'Statistics are no longer available for this session.'
    )

    expect(
      screen.queryByRole('button', {
        name: 'Retry Statistics'
      })
    ).not.toBeInTheDocument()
  })

  it('navigates between results and the tabbed statistics view', async () => {
    const user = userEvent.setup()

    renderResults()

    await user.click(
      screen.getByRole('button', {
        name: 'Compare Your Results'
      })
    )

    expect(
      screen.getByRole('dialog', {
        name: 'More statistics'
      })
    ).toBeInTheDocument()

    expect(
      screen.getByText('Daily #42 · Musical Instruments')
    ).toBeInTheDocument()

    expect(
      screen.getByRole('tab', {
        name: 'Answer Times'
      })
    ).toHaveAttribute('aria-selected', 'true')

    expect(
      screen.getByText('Time per Correct Answer')
    ).toBeInTheDocument()

    expect(
      screen.queryByRole('heading', {
        name: 'Most common answers'
      })
    ).not.toBeInTheDocument()

    await user.click(
      screen.getByRole('tab', {
        name: 'Daily Stats'
      })
    )

    expect(
      screen.getByRole('heading', {
        name: 'Most common answers'
      })
    ).toBeInTheDocument()

    expect(
      screen.queryByRole('tab', {
        name: 'Leaderboard'
      })
    ).not.toBeInTheDocument()

    await user.click(
      screen.getByRole('button', {
        name: 'Back to Results'
      })
    )

    expect(
      screen.getByRole('dialog', {
        name: 'Great job!'
      })
    ).toBeInTheDocument()

    expect(
      screen.getByRole('button', {
        name: 'Share Results'
      })
    ).toBeEnabled()

    // Reopening statistics should return to the first tab.
    await user.click(
      screen.getByRole('button', {
        name: 'Compare Your Results'
      })
    )

    expect(
      screen.getByRole('tab', {
        name: 'Answer Times'
      })  
    ).toHaveAttribute('aria-selected', 'true')
  })

  it('requests closure when viewing answers', async () => {
    const user = userEvent.setup()

    const { onClose } = renderResults()

    await user.click(
      screen.getByRole('button', {
        name: 'View Answers'
      })
    )

    expect(onClose).toHaveBeenCalledOnce()
  })

  it('copies results and resets the copy feedback after two seconds', async () => {
    vi.useFakeTimers()

    let resolveCopy!: () => void

    copyMock.mockReturnValue(
      new Promise<void>(resolve => {
        resolveCopy = resolve
      })
    )

    renderResults()

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Share Results'
      })
    )

    expect(
      screen.getByRole('button', {
        name: 'Copying...'
      })
    ).toBeDisabled()

    expect(copyMock).toHaveBeenCalledOnce()

    expect(copyMock).toHaveBeenCalledWith([
      'NameTendle #42',
      '',
      '✅ 10/10 answers',
      '⏱️ Normal: 00:30.00',
      '',
      'https://nametendle.onrender.com'
    ].join('\n'))

    await act(async () => {
      resolveCopy()
    })

    expect(
      screen.getByRole('button', {
        name: 'Copied!'
      })
    ).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(1999)
    })

    expect(
      screen.getByRole('button', {
        name: 'Copied!'
      })
    ).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(1)
    })

    expect(
      screen.getByRole('button', {
        name: 'Share Results'
      })
    ).toBeEnabled()
  })

  it('allows the player to retry after a clipboard failure', async () => {
    const user = userEvent.setup()

    copyMock.mockRejectedValueOnce(
      new Error('Clipboard access denied')
    )

    renderResults()

    await user.click(
      screen.getByRole('button', {
        name: 'Share Results'
      })
    )

    const retryButton = await screen.findByRole(
      'button',
      { name: 'Copy failed — retry' }
    )

    expect(retryButton).toBeEnabled()

    await user.click(retryButton)

    expect(
      await screen.findByRole('button', {
        name: 'Copied!'
      })
    ).toBeInTheDocument()

    expect(copyMock).toHaveBeenCalledTimes(2)
  })

  it('updates the displayed streaks when game history changes', async () => {
    renderResults()

    const streaks = within(
      screen.getByRole('region', {
        name: 'Daily streaks'
      })
    )

    expect(streaks.getAllByText('0')).toHaveLength(2)

    await act(async () => {
      const session = createSessionResponse(10)

      await recordGameProgress(session, session)
    })

    expect(streaks.getAllByText('1')).toHaveLength(2)

    await act(async () => {
      await refreshGameHistory('2026-12-11')
    })

    expect(streaks.getByText('0')).toBeInTheDocument()
    expect(streaks.getByText('1')).toBeInTheDocument()
  })
})