import type { Answer } from '../../types/answer'
import type { TargetCount } from '../../types/game'
import './AnswerList.css'

interface AnswerListProps {
  acceptedAnswers: readonly Answer[]
  targetCount: TargetCount
}

function AnswerList({
  acceptedAnswers,
  targetCount
}: AnswerListProps) {
  return (
    <ol
      className={`answer-list ${
        targetCount === 20 ? 'two-columns' : ''
      }`}
    >
      {Array.from({ length: targetCount }, (_, index) => {
        const acceptedAnswer = acceptedAnswers[index]

        return (
          <li
            className={`answer-slot ${
              acceptedAnswer ? 'answer-slot--filled' : ''
            }`}
            key={index}
          >
            <span className="answer-number">
              {index + 1}.
            </span>

            {acceptedAnswer ? (
              <>
                <span className="answer-value">
                  {acceptedAnswer.name}
                </span>

                <span
                  className="answer-checkmark"
                  aria-hidden="true"
                >
                  ✓
                </span>
              </>
            ) : (
              <span className="answer-placeholder">—</span>
            )}
          </li>
        )
      })}
    </ol>
  )
}

export default AnswerList