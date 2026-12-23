import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import AnswerFeedback from '../../src/components/AnswerFeedback/AnswerFeedback'

describe('AnswerFeedback', () => {
  it('displays no message when feedback is unavailable', () => {
    render(
      <AnswerFeedback
        feedback={null}
        isSubmitting={false}
      />
    )

    expect(screen.queryByText('Correct!'))
      .not.toBeInTheDocument()

    expect(screen.queryByText(/Answer not accepted/))
      .not.toBeInTheDocument()

    expect(screen.queryByText(/Already submitted/))
      .not.toBeInTheDocument()

    expect(screen.queryByText('Submitting answer...'))
      .not.toBeInTheDocument()
  })

  it.each([
    ['correct', 'Correct!'],
    ['incorrect', '"Piano" - Answer not accepted'],
    ['duplicate', '"Piano" - Already submitted']
  ] as const)(
    'displays the appropriate message for %s feedback',
    (status, expected) => {
      render(
        <AnswerFeedback
          feedback={{
            status,
            submissionId: 1,
            answer: 'Piano'
          }}
          isSubmitting={false}
        />
      )

      expect(screen.getByText(expected))
        .toBeInTheDocument()
    }
  )

  it('displays a pending message while submitting', () => {
    render(
      <AnswerFeedback
        feedback={null}
        isSubmitting={true}
      />
    )

    expect(screen.getByText('Submitting answer...'))
      .toBeInTheDocument()
  })

  it('keeps feedback visible while other submissions are pending', () => {
    render(
      <AnswerFeedback
        feedback={{
          status: 'correct',
          submissionId: 1,
          answer: 'Piano'
        }}
        isSubmitting={true}
      />
    )

    expect(screen.getByText('Correct!'))
      .toBeInTheDocument()

    expect(screen.queryByText('Submitting answer...'))
      .not.toBeInTheDocument()
  })

  it('replaces the pending message when submission finishes', () => {
    const { rerender } = render(
      <AnswerFeedback
        feedback={null}
        isSubmitting={true}
      />
    )

    expect(screen.getByText('Submitting answer...'))
      .toBeInTheDocument()

    rerender(
      <AnswerFeedback
        feedback={{
          status: 'correct',
          submissionId: 1,
          answer: 'Piano'
        }}
        isSubmitting={false}
      />
    )

    expect(screen.queryByText('Submitting answer...'))
      .not.toBeInTheDocument()

    expect(screen.getByText('Correct!'))
      .toBeInTheDocument()
  })
})