import {
  render,
  screen,
  within
} from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import RankedAnswerList from '../../src/components/RankedAnswerList/RankedAnswerList'
import { createStatistics } from '../fixtures/statisticsFixtures'

describe('RankedAnswerList', () => {
  it('displays an empty state when no answers qualify', () => {
    render(
      <RankedAnswerList
        title="Least common answers"
        answers={[]}
      />
    )

    expect(
      screen.getByRole('heading', {
        name: 'Least common answers'
      })
    ).toBeInTheDocument()

    expect(
      screen.getByText('No qualifying answers yet.')
    ).toBeInTheDocument()

    expect(screen.queryByRole('list'))
      .not.toBeInTheDocument()
  })

  it('preserves the ranking order supplied by the backend', () => {
    const statistics = createStatistics()

    render(
      <RankedAnswerList
        title="Most common answers"
        answers={statistics.mostCommonAnswers}
      />
    )

    const items = screen.getAllByRole('listitem')

    expect(items).toHaveLength(2)
    expect(items[0]).toHaveTextContent('Piano')
    expect(items[1]).toHaveTextContent('Guitar')

    expect(
      within(items[0]).getByText('80%')
    ).toBeInTheDocument()

    expect(
      within(items[1]).getByText('60%')
    ).toBeInTheDocument()

    expect(
      items[0].querySelector('.ranked-answer-fill')
    ).toHaveStyle({
      width: '80%'
    })
  })

  it('uses singular and plural player labels correctly', () => {
    const statistics = createStatistics()

    render(
      <RankedAnswerList
        title="Least common answers"
        answers={statistics.rarestAnswers}
      />
    )

    const items = screen.getAllByRole('listitem')

    expect(items[0]).toHaveTextContent('Theremin')
    expect(items[1]).toHaveTextContent('Harp')

    expect(
      within(items[0]).getByText('1 player')
    ).toBeInTheDocument()

    expect(
      within(items[1]).getByText('2 players')
    ).toBeInTheDocument()
  })

  it('handles very small and unavailable popularity percentages', () => {
    render(
      <RankedAnswerList
        title="Least common answers"
        answers={[
          {
            id: 1,
            name: 'Theremin',
            overallCount: 1,
            overallPopularityPercent: 0
          },
          {
            id: 2,
            name: 'Harp',
            overallCount: 0,
            overallPopularityPercent: null
          }
        ]}
      />
    )

    const items = screen.getAllByRole('listitem')

    expect(
      within(items[0]).getByText('<0.01%')
    ).toBeInTheDocument()

    expect(
      within(items[1]).getByText('—')
    ).toBeInTheDocument()

    expect(
      items[1].querySelector('.ranked-answer-fill')
    ).toBeNull()
  })
})