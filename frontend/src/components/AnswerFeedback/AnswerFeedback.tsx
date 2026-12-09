import type { SubmissionStatus } from '../../types/api'
import './AnswerFeedback.css'

type AnswerFeedbackStatus =
  Exclude<SubmissionStatus, 'closed'>

export interface AnswerFeedbackData {
  status: AnswerFeedbackStatus
  submissionId: number
}

interface AnswerFeedbackProps {
  feedback: AnswerFeedbackData | null
  isSubmitting: boolean
}

const feedbackMessages: Record<AnswerFeedbackStatus, string> = {
  correct: 'Correct!',
  incorrect: 'Answer not accepted.',
  duplicate: 'Already submitted!'
}

function AnswerFeedback({
  feedback,
  isSubmitting
}: AnswerFeedbackProps) {
  return (
    <div className="answer-feedback" aria-live="polite">
      {isSubmitting ? (
        <span className="feedback-message--pending">
          Submitting answer...
        </span>
      ) : feedback && (
        <span
          key={feedback.submissionId}
          className={`feedback-message feedback-message--${feedback.status}`}
        >
          {feedbackMessages[feedback.status]}
        </span>
      )}
    </div>
  )
}

export default AnswerFeedback