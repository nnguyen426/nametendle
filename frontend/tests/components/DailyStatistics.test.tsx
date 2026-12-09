import {
  render,
  screen,
  within
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import DailyStatistics from '../../src/components/DailyStatistics/DailyStatistics'
import {
  createHistogram,
  createStatistics
} from '../fixtures/statisticsFixtures'

describe('DailyStatistics', () => {
  it('displays challenge information and completion summaries', () => {
    render(
      <DailyStatistics
        prompt="Musical Instruments"
        statistics={createStatistics()}
        onBack={vi.fn()}
        onClose={vi.fn()}
      />
    )

    expect(
      screen.getByText('Daily #42 · Musical Instruments')
    ).toBeInTheDocument()

    const summary = screen.getByRole('region', {
      name: 'Completion statistics'
    })

    expect(
      within(summary).getByText('Normal completions')
    ).toBeInTheDocument()

    expect(
      within(summary).getByText('10')
    ).toBeInTheDocument()

    expect(
      within(summary).getByText('83.3% completed')
    ).toBeInTheDocument()

    expect(
      within(summary).getByText('Hard completions')
    ).toBeInTheDocument()

    expect(
      within(summary).getByText('4')
    ).toBeInTheDocument()

    expect(
      within(summary).getByText('80.0% completed')
    ).toBeInTheDocument()
  })

  it('handles challenges without finalized outcomes', () => {
    const statistics = createStatistics({
      normal: createHistogram(10, {
        counts: Array<number>(13).fill(0),
        completedCount: 0,
        unfinishedCount: 0,
        finalizedAttemptCount: 0,
        completionRatePercent: null
      }),
      hard: createHistogram(20, {
        counts: Array<number>(13).fill(0),
        completedCount: 0,
        unfinishedCount: 0,
        finalizedAttemptCount: 0,
        completionRatePercent: null
      }),
      mostCommonAnswers: [],
      rarestAnswers: []
    })

    render(
      <DailyStatistics
        prompt="Musical Instruments"
        statistics={statistics}
        onBack={vi.fn()}
        onClose={vi.fn()}
      />
    )

    expect(
      screen.getAllByText('No finalized outcomes')
    ).toHaveLength(2)

    expect(
      screen.getAllByText('No qualifying answers yet.')
    ).toHaveLength(2)
  })

  it('renders the correct answers in each ranking section', () => {
    render(
      <DailyStatistics
        prompt="Musical Instruments"
        statistics={createStatistics()}
        onBack={vi.fn()}
        onClose={vi.fn()}
      />
    )

    const common = screen.getByRole('region', {
      name: 'Most common answers'
    })

    const rare = screen.getByRole('region', {
      name: 'Least common answers'
    })

    expect(
      within(common).getByText('Piano')
    ).toBeInTheDocument()

    expect(
      within(common).getByText('Guitar')
    ).toBeInTheDocument()

    expect(
      within(rare).getByText('Theremin')
    ).toBeInTheDocument()

    expect(
      within(rare).getByText('Harp')
    ).toBeInTheDocument()

    expect(
      within(rare).queryByText('Piano')
    ).not.toBeInTheDocument()
  })

  it('calls the appropriate navigation handlers', async () => {
    const user = userEvent.setup()
    const onBack = vi.fn()
    const onClose = vi.fn()

    render(
      <DailyStatistics
        prompt="Musical Instruments"
        statistics={createStatistics()}
        onBack={onBack}
        onClose={onClose}
      />
    )

    await user.click(
      screen.getByRole('button', {
        name: 'Back to results'
      })
    )

    expect(onBack).toHaveBeenCalledOnce()
    expect(onClose).not.toHaveBeenCalled()

    await user.click(
      screen.getByRole('button', {
        name: 'View answers'
      })
    )

    expect(onClose).toHaveBeenCalledOnce()
    expect(onBack).toHaveBeenCalledOnce()
  })
})