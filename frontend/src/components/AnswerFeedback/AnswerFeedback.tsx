import type { SubmissionStatus } from '../../types/api'
import './AnswerFeedback.css'

type AnswerFeedbackStatus =
  Exclude<SubmissionStatus, 'closed'>

export interface AnswerFeedbackData {
  status: AnswerFeedbackStatus
  submissionId: number
  answer: string
}

interface AnswerFeedbackProps {
  feedback: AnswerFeedbackData | null
  isSubmitting: boolean
}

const feedbackMessages: Record<
  AnswerFeedbackStatus,
  (answer: string) => string
> = {
  correct: () => 'Correct!',
  incorrect: answer => `"${answer}" - Answer not accepted`,
  duplicate: answer => `"${answer}" - Already submitted`
}

function AnswerFeedback({
  feedback,
  isSubmitting
}: AnswerFeedbackProps) {
  return (
    <div className="answer-feedback" aria-live="polite">
      {feedback ? (
        <span
          key={feedback.submissionId}
          className={`feedback-message feedback-message--${feedback.status}`}
        >
          {feedbackMessages[feedback.status](feedback.answer)}
        </span>
      ) : isSubmitting ? (
        <span className="feedback-message--pending">
          Submitting answer...
        </span>
      ) : null}
    </div>
  )
}

export default AnswerFeedback