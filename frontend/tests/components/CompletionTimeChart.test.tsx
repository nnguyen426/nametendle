import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import CompletionTimeChart from '../../src/components/CompletionTimeChart/CompletionTimeChart'
import { createHistogram } from '../fixtures/statisticsFixtures'

describe('CompletionTimeChart', () => {
  it('displays an unavailable message for invalid statistics', () => {
    render(
      <CompletionTimeChart
        counts={[]}
        bucketSizeMs={15_000}
        unfinishedCount={0}
        elapsedTimeMs={30_000}
      />
    )

    expect(
      screen.getByText(
        'Completion time comparison is unavailable.'
      )
    ).toBeInTheDocument()

    expect(screen.queryByRole('img'))
      .not.toBeInTheDocument()
  })

  it('displays an empty state when no finalized outcomes exist', () => {
    render(
      <CompletionTimeChart
        counts={Array<number>(13).fill(0)}
        bucketSizeMs={15_000}
        unfinishedCount={0}
        elapsedTimeMs={null}
      />
    )

    expect(
      screen.getByText('No finalized outcomes yet.')
    ).toBeInTheDocument()

    expect(screen.queryByRole('img'))
      .not.toBeInTheDocument()
  })

  it.each([
    {
      targetCount: 10,
      elapsedTimeMs: 30_000,
      expected: 'Your interval: 00:30–00:45'
    },
    {
      targetCount: 20,
      elapsedTimeMs: 60_000,
      expected: 'Your interval: 01:00–01:30'
    },
    {
      targetCount: 10,
      elapsedTimeMs: 240_000,
      expected: 'Your interval: 03:00+'
    },
    {
      targetCount: 10,
      elapsedTimeMs: null,
      expected: 'Your outcome: Unfinished'
    }
  ] as const)(
    'highlights the correct player outcome: $expected',
    ({ targetCount, elapsedTimeMs, expected }) => {
      const histogram = createHistogram(targetCount)

      const { container } = render(
        <CompletionTimeChart
          counts={histogram.counts}
          bucketSizeMs={histogram.bucketSizeMs}
          unfinishedCount={histogram.unfinishedCount}
          elapsedTimeMs={elapsedTimeMs}
        />
      )

      expect(
        screen.getByText(expected)
      ).toBeInTheDocument()

      expect(
        screen.getByText('You').closest(
          '.completion-chart-bar'
        )
      ).toHaveClass(
        'completion-chart-bar--highlighted'
      )

      expect(
        container.querySelectorAll(
          '.completion-chart-bar--highlighted'
        )
      ).toHaveLength(1)
    }
  )

  it('handles invalid player completion times', () => {
    const histogram = createHistogram(10)

    render(
      <CompletionTimeChart
        counts={histogram.counts}
        bucketSizeMs={histogram.bucketSizeMs}
        unfinishedCount={histogram.unfinishedCount}
        elapsedTimeMs={-1}
      />
    )

    expect(
      screen.getByText(
        'Your completion time is unavailable.'
      )
    ).toBeInTheDocument()

    expect(screen.queryByText('You'))
      .not.toBeInTheDocument()
  })

  it('renders bucket counts and accessible chart information', () => {
    const histogram = createHistogram(10)

    const { container } = render(
      <CompletionTimeChart
        counts={histogram.counts}
        bucketSizeMs={histogram.bucketSizeMs}
        unfinishedCount={histogram.unfinishedCount}
        elapsedTimeMs={30_000}
      />
    )

    const chart = screen.getByRole('img')

    expect(chart).toHaveAccessibleName(
      /00:30–00:45: 7 sessions/
    )

    expect(chart).toHaveAccessibleName(
      /Unfinished: 2 sessions/
    )

    expect(
      screen.getByText('1 player')
    ).toBeInTheDocument()

    expect(
      screen.getByText('7 players')
    ).toBeInTheDocument()

    expect(
      screen.getByText('DNF')
    ).toBeInTheDocument()

    expect(
      container.querySelectorAll(
        '.completion-chart-bar'
      )
    ).toHaveLength(14)

    const highlightedBar = container.querySelector(
      '.completion-chart-bar--highlighted'
    )

    expect(highlightedBar).toHaveStyle({
      height: '100%'
    })
  })

  it('renders a chart containing only unfinished outcomes', () => {
    render(
      <CompletionTimeChart
        counts={Array<number>(13).fill(0)}
        bucketSizeMs={15_000}
        unfinishedCount={5}
        elapsedTimeMs={null}
      />
    )

    expect(
      screen.getByText('Your outcome: Unfinished')
    ).toBeInTheDocument()

    expect(
      screen.getByText('5 players')
    ).toBeInTheDocument()

    expect(
      screen.getByText('You').closest(
        '.completion-chart-bar'
      )
    ).toHaveStyle({
      height: '100%'
    })
  })
})