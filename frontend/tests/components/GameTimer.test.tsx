import { act, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import GameTimer from '../../src/components/GameTimer/GameTimer'
import { formatElapsedTime } from '../../src/utils/formatElapsedTime'

beforeEach(() => {
  vi.useFakeTimers({
    toFake: [
      'performance',
      'requestAnimationFrame',
      'cancelAnimationFrame'
    ]
  })
})

describe('GameTimer', () => {
  it('displays elapsed gameplay time and updates as time passes', () => {
    const startedAt = performance.now()

    render(
      <GameTimer
        displayStartedAt={startedAt}
        finishedElapsedTimeMs={null}
      />
    )

    const timer = screen.getByRole('timer')

    expect(timer).toHaveTextContent('00:00.00')

    act(() => {
      vi.advanceTimersToNextFrame()
    })

    expect(timer).toHaveTextContent(
      formatElapsedTime(
        performance.now() - startedAt
      )
    )

    expect(timer).not.toHaveTextContent('00:00.00')
  })

  it('displays and preserves the authoritative final time', () => {
    const startedAt = performance.now()

    const { rerender } = render(
      <GameTimer
        displayStartedAt={startedAt}
        finishedElapsedTimeMs={null}
      />
    )

    act(() => {
      vi.advanceTimersByTime(1000)
    })

    rerender(
      <GameTimer
        displayStartedAt={startedAt}
        finishedElapsedTimeMs={945}
      />
    )

    const timer = screen.getByRole('timer')

    expect(timer).toHaveTextContent('00:00.94')

    act(() => {
      vi.advanceTimersByTime(5000)
    })

    expect(timer).toHaveTextContent('00:00.94')
  })
})