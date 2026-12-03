import { useId } from 'react'
import type { RankedAnswerResponse } from '../../types/api'
import { formatPopularity } from '../../utils/formatPopularity'
import './RankedAnswerList.css'

interface RankedAnswerListProps {
  title: string
  answers: readonly RankedAnswerResponse[]
}

function RankedAnswerList({
  title,
  answers
}: RankedAnswerListProps) {
  const titleId = useId()

  return (
    <section
      className="ranked-answer-section"
      aria-labelledby={titleId}
    >
      <h3 id={titleId} className="ranked-answer-title">
        {title}
      </h3>

      {answers.length === 0 ? (
        <p className="ranked-answer-empty">
          No qualifying answers yet.
        </p>
      ) : (
        <ol className="ranked-answer-list">
          {answers.map(answer => (
            <li key={answer.id}>
              <div className="ranked-answer-row">
                <span className="ranked-answer-name">
                  {answer.name}
                </span>

                <span className="ranked-answer-percentage">
                  {formatPopularity(
                    answer.overallPopularityPercent,
                    answer.overallCount
                  )}
                </span>
              </div>

              {answer.overallPopularityPercent !== null && (
                <div
                  className="ranked-answer-track"
                  aria-hidden="true"
                >
                  <div
                    className="ranked-answer-fill"
                    style={{
                      width:
                        `${answer.overallPopularityPercent}%`
                    }}
                  />
                </div>
              )}

              <span
                className="ranked-answer-count"
                title="Counted game sessions, not necessarily unique players"
              >
                {answer.overallCount.toLocaleString()}
                {' '}
                {answer.overallCount === 1
                  ? 'player'
                  : 'players'}
              </span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

export default RankedAnswerList