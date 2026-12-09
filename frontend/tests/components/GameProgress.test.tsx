import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import GameProgress from '../../src/components/GameProgress/GameProgress'

describe('GameProgress', () => {
  it.each([
    [0, 10, 0],
    [1, 10, 0.1],
    [5, 10, 0.5],
    [10, 10, 1],
    [0, 20, 0],
    [5, 20, 0.25],
    [10, 20, 0.5],
    [20, 20, 1]
  ] as const)(
    'displays %i out of %i answers',
    (correctCount, targetCount, expectedScale) => {
      render(
        <GameProgress
          correctCount={correctCount}
          targetCount={targetCount}
        />
      )

      expect(
        screen.getByText(
          `${correctCount} / ${targetCount}`
        )
      ).toBeInTheDocument()

      const progressBar = screen.getByRole(
        'progressbar',
        { name: 'Game progress' }
      )

      expect(progressBar).toHaveAttribute(
        'aria-valuemin',
        '0'
      )

      expect(progressBar).toHaveAttribute(
        'aria-valuemax',
        String(targetCount)
      )

      expect(progressBar).toHaveAttribute(
        'aria-valuenow',
        String(correctCount)
      )

      expect(progressBar).toHaveAttribute(
        'aria-valuetext',
        `${correctCount} of ${targetCount} answers`
      )

      const fill = progressBar.querySelector(
        '.progress-fill'
      )

      expect(fill).toHaveStyle({
        transform: `scaleX(${expectedScale})`
      })
    }
  )

  it('updates progress when another answer is accepted', () => {
    const { rerender } = render(
      <GameProgress
        correctCount={4}
        targetCount={10}
      />
    )

    rerender(
      <GameProgress
        correctCount={5}
        targetCount={10}
      />
    )

    expect(
      screen.getByText('5 / 10')
    ).toBeInTheDocument()

    expect(
      screen.queryByText('4 / 10')
    ).not.toBeInTheDocument()

    expect(
      screen.getByRole('progressbar')
    ).toHaveAttribute('aria-valuenow', '5')
  })
})