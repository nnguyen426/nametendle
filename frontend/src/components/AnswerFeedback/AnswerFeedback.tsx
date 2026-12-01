import type { ValidationResult } from '../../utils/validateAnswer'
import './AnswerFeedback.css'

export interface AnswerFeedbackData {
  status: ValidationResult['status']
  submissionId: number
}

interface AnswerFeedbackProps {
  feedback: AnswerFeedbackData | null
}

const feedbackMessages: Record<ValidationResult['status'], string> = {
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