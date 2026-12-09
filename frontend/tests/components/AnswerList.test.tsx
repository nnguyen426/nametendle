import {
  render,
  screen,
  within
} from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { AcceptedAnswer } from '../../src/types/answer'
import type { AnswerPopularityResponse } from '../../src/types/api'
import AnswerList from '../../src/components/AnswerList/AnswerList'

const answers: readonly AcceptedAnswer[] = [
  {
    id: 1,
    name: 'Piano',
    position: 1
  },
  {
    id: 2,
    name: 'Guitar',
    position: 2
  }
]

const popularity: readonly AnswerPopularityResponse[] = [
  {
    ...answers[1],
    normalCount: 25,
    hardCount: 10,
    overallCount: 30,
    normalPopularityPercent: 50,
    hardPopularityPercent: 40,
    overallPopularityPercent: 60
  },
  {
    ...answers[0],
    normalCount: 1,
    hardCount: 0,
    overallCount: 1,
    normalPopularityPercent: 2,
    hardPopularityPercent: 0,
    overallPopularityPercent: 2
  }
]

describe('AnswerList', () => {
  it.each([10, 20] as const)(
    'renders %i answer slots',
    targetCount => {
      render(
        <AnswerList
          acceptedAnswers={[]}
          targetCount={targetCount}
          isFinished={false}
          answerPopularity={null}
        />
      )

      expect(
        screen.getAllByRole('listitem')
      ).toHaveLength(targetCount)

      expect(
        screen.getAllByText('—')
      ).toHaveLength(targetCount)
    }
  )

  it.each([10, 20] as const)(
    'uses the correct layout class for %i answers',
    targetCount => {
      render(
        <AnswerList
          acceptedAnswers={[]}
          targetCount={targetCount}
          isFinished={false}
          answerPopularity={null}
        />
      )

      const list = screen.getByRole('list')

      if (targetCount === 20) {
        expect(list).toHaveClass('two-columns')
      } else {
        expect(list).not.toHaveClass('two-columns')
      }
    }
  )

  it('renders accepted answers in submission order', () => {
    render(
      <AnswerList
        acceptedAnswers={answers}
        targetCount={10}
        isFinished={false}
        answerPopularity={null}
      />
    )

    const slots = screen.getAllByRole('listitem')

    expect(slots[0]).toHaveTextContent('1.')
    expect(slots[0]).toHaveTextContent('Piano')

    expect(slots[1]).toHaveTextContent('2.')
    expect(slots[1]).toHaveTextContent('Guitar')

    expect(slots[2]).toHaveTextContent('3.')
    expect(slots[2]).toHaveTextContent('—')
  })

  it('displays checkmarks while gameplay is active', () => {
    render(
      <AnswerList
        acceptedAnswers={answers}
        targetCount={10}
        isFinished={false}
        answerPopularity={popularity}
      />
    )

    expect(
      screen.getAllByText('✓')
    ).toHaveLength(2)

    expect(
      screen.queryByText('60%')
    ).not.toBeInTheDocument()
  })

  it('adds newly accepted answers when properties change', () => {
    const { rerender } = render(
      <AnswerList
        acceptedAnswers={[]}
        targetCount={10}
        isFinished={false}
        answerPopularity={null}
      />
    )

    expect(
      screen.queryByText('Piano')
    ).not.toBeInTheDocument()

    rerender(
      <AnswerList
        acceptedAnswers={answers}
        targetCount={10}
        isFinished={false}
        answerPopularity={null}
      />
    )

    expect(screen.getByText('Piano'))
      .toBeInTheDocument()

    expect(screen.getByText('Guitar'))
      .toBeInTheDocument()

    expect(
      screen.getAllByRole('listitem')
    ).toHaveLength(10)

    expect(
      screen.getAllByText('—')
    ).toHaveLength(8)
  })

  it('displays overall popularity after the game finishes', () => {
    render(
      <AnswerList
        acceptedAnswers={answers}
        targetCount={10}
        isFinished={true}
        answerPopularity={popularity}
      />
    )

    const slots = screen.getAllByRole('listitem')

    expect(
      within(slots[0]).getByText('2%')
    ).toBeInTheDocument()

    expect(
      within(slots[0]).getByText('1 player')
    ).toBeInTheDocument()

    expect(
      within(slots[1]).getByText('60%')
    ).toBeInTheDocument()

    expect(
      within(slots[1]).getByText('30 players')
    ).toBeInTheDocument()

    expect(
      screen.queryByText('✓')
    ).not.toBeInTheDocument()
  })

  it('displays unavailable popularity when statistics are missing', () => {
    render(
      <AnswerList
        acceptedAnswers={answers}
        targetCount={10}
        isFinished={true}
        answerPopularity={null}
      />
    )

    expect(
      screen.getAllByLabelText('Popularity unavailable')
    ).toHaveLength(2)
  })

  it('handles partially available popularity statistics', () => {
    render(
      <AnswerList
        acceptedAnswers={answers}
        targetCount={10}
        isFinished={true}
        answerPopularity={[popularity[0]]}
      />
    )

    const slots = screen.getAllByRole('listitem')

    expect(
      within(slots[0]).getByLabelText(
        'Popularity unavailable'
      )
    ).toBeInTheDocument()

    expect(
      within(slots[1]).getByText('60%')
    ).toBeInTheDocument()
  })
})