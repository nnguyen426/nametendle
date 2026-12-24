import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import AnswerTimingChart from '../../src/components/AnswerTimingChart/AnswerTimingChart'

describe('AnswerTimingChart', () => {
  it('displays a message when no timing data is available', () => {
    render(<AnswerTimingChart timings={[]} />)

    expect(
      screen.getByText('No answer timing data available yet.')
    ).toBeInTheDocument()
  })

  it('displays personal and average timings in the tooltip', async () => {
    const user = userEvent.setup()

    render(
      <AnswerTimingChart
        timings={[
          {
            position: 1,
            personalAnswer: 'Piano',
            personalIntervalMs: 2000,
            averageIntervalMs: 4500,
            otherPlayerCount: 3
          }
        ]}
      />
    )

    await user.hover(
      screen.getByRole('button', {
        name: 'Answer #1'
      })
    )

    const tooltip = screen.getByRole('tooltip')

    expect(tooltip)
      .toHaveTextContent('Answer #1 — Piano')

    expect(
      within(tooltip).getByText('2.00 s')
    ).toBeInTheDocument()

    expect(
      within(tooltip).getByText('4.50 s')
    ).toBeInTheDocument()
  })

  it('displays the actual duration for visually capped timings', async () => {
    const user = userEvent.setup()

    render(
      <AnswerTimingChart
        timings={[
          {
            position: 1,
            personalAnswer: 'Piano',
            personalIntervalMs: 14_400_000,
            averageIntervalMs: 5000,
            otherPlayerCount: 3
          }
        ]}
      />
    )

    await user.hover(
      screen.getByRole('button', {
        name: 'Answer #1'
      })
    )

    expect(
      within(screen.getByRole('tooltip'))
        .getByText('4h 0m 0.00s')
    ).toBeInTheDocument()
  })
})