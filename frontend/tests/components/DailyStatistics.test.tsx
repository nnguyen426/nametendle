import {
  render,
  screen,
  within
} from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import DailyStatistics from '../../src/components/DailyStatistics/DailyStatistics'
import {
  createHistogram,
  createStatistics
} from '../fixtures/statisticsFixtures'

describe('DailyStatistics', () => {
  it('displays completion summaries', () => {
    render(
      <DailyStatistics
        statistics={createStatistics()}
      />
    )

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
        statistics={statistics}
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
        statistics={createStatistics()}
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
})