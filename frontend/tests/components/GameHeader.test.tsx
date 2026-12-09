import { act, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import GameHeader from '../../src/components/GameHeader/GameHeader'

beforeEach(() => {
  vi.useFakeTimers()

  vi.setSystemTime(
    new Date(2026, 11, 9, 23, 59, 58)
  )
})

describe('GameHeader', () => {
  it('displays a placeholder when the challenge is unavailable', () => {
    render(
      <GameHeader
        challengeNumber={null}
        scheduledDate={null}
      />
    )

    expect(
      screen.getByRole('heading', {
        name: 'NameTendle'
      })
    ).toBeInTheDocument()

    expect(
      screen.getByText('Daily —')
    ).toBeInTheDocument()

    expect(
      screen.queryByRole('timer')
    ).not.toBeInTheDocument()
  })

  it('displays the challenge number and updates the countdown', () => {
    render(
      <GameHeader
        challengeNumber={42}
        scheduledDate="2026-12-09"
      />
    )

    expect(
      screen.getByText('Daily #42')
    ).toBeInTheDocument()

    const countdown = screen.getByRole('timer')

    expect(countdown).toHaveTextContent(
      'Next in 00:00:02'
    )

    act(() => {
      vi.advanceTimersByTime(1000)
    })

    expect(countdown).toHaveTextContent(
      'Next in 00:00:01'
    )

    act(() => {
      vi.advanceTimersByTime(1000)
    })

    expect(countdown).toHaveTextContent(
      'Next challenge available'
    )
  })

  it('displays a fresh countdown when the next challenge loads', () => {
    const { rerender } = render(
      <GameHeader
        challengeNumber={42}
        scheduledDate="2026-12-09"
      />
    )

    act(() => {
      vi.advanceTimersByTime(2000)
    })

    expect(
      screen.getByRole('timer')
    ).toHaveTextContent(
      'Next challenge available'
    )

    rerender(
      <GameHeader
        challengeNumber={43}
        scheduledDate="2026-12-10"
      />
    )

    expect(
      screen.getByText('Daily #43')
    ).toBeInTheDocument()

    expect(
      screen.queryByText('Daily #42')
    ).not.toBeInTheDocument()

    expect(
      screen.getByRole('timer')
    ).toHaveTextContent(
      'Next in 24:00:00'
    )
  })
})