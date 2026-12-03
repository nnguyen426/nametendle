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
}

const feedbackMessages: Record<AnswerFeedbackStatus, string> = {
  correct: 'Correct!',
  incorrect: 'Answer not accepted.',
  duplicate: 'Already submitted!'
}

function AnswerFeedback({ feedback }: AnswerFeedbackProps) {
  return (
    <div className="answer-feedback" aria-live="polite">
      {feedback && (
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