import type { AcceptedAnswer } from '../../types/answer'
import type { TargetCount } from '../../types/game'
import type { AnswerPopularityResponse } from '../../types/api'
import { formatPopularity } from '../../utils/formatPopularity'
import './AnswerList.css'

interface AnswerListProps {
  acceptedAnswers: readonly AcceptedAnswer[]
  targetCount: TargetCount
  isFinished: boolean
  answerPopularity: readonly AnswerPopularityResponse[] | null
}

function AnswerList({
  acceptedAnswers,
  targetCount,
  isFinished,
  answerPopularity
}: AnswerListProps) {
  const popularityById =
    new Map<number, AnswerPopularityResponse>()

  for (const statistic of answerPopularity ?? []) {
    popularityById.set(
      statistic.id,
      statistic
    )
  }
  
  return (
    <ol
      className={`answer-list${
        targetCount === 20 ? ' two-columns' : ''
      }${isFinished ? ' answer-list--finished' : ''}`}
    >
      {Array.from({ length: targetCount }, (_, index) => {
        const acceptedAnswer = acceptedAnswers[index]

        const popularity = acceptedAnswer
          ? popularityById.get(acceptedAnswer.id)
          : undefined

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

                {!isFinished ? (
                  <span
                    className="answer-checkmark"
                    aria-hidden="true"
                  >
                    ✓
                  </span>
                ) : popularity !== undefined ? (
                  <span className="answer-popularity">
                    <span className="answer-popularity-percent">
                      {formatPopularity(
                        popularity.overallPopularityPercent,
                        popularity.overallCount
                      )}
                    </span>

                    <span
                      className="answer-popularity-count"
                      title="Counted game sessions, not necessarily unique players"
                    >
                      {popularity.overallCount.toLocaleString()}
                      {' '}
                      {popularity.overallCount === 1
                        ? 'player'
                        : 'players'}
                    </span>
                  </span>
                ) : (
                  <span
                    className="answer-popularity"
                    aria-label="Popularity unavailable"
                  >
                    —
                  </span>
                )}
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