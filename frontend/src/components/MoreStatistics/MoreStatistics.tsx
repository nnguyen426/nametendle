import { useId, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import type { SessionStatisticsResponse } from '../../types/api'
import AnswerTimingChart from '../AnswerTimingChart/AnswerTimingChart'
import DailyStatistics from '../DailyStatistics/DailyStatistics'
import StatisticsIcon from '../StatisticsIcon/StatisticsIcon'
import './MoreStatistics.css'

interface MoreStatisticsProps {
  prompt: string
  statistics: SessionStatisticsResponse
  onBack: () => void
  onClose: () => void
}

const TABS = [
  { id: 'personal', label: 'Answer Times', icon: 'line' },
  { id: 'daily', label: 'Daily Stats', icon: 'bar' }
] as const
type StatisticsTab = typeof TABS[number]['id']

function MoreStatistics({
  prompt,
  statistics,
  onBack,
  onClose
}: MoreStatisticsProps) {
  const [activeTab, setActiveTab] =
    useState<StatisticsTab>('personal')

  const tabGroupId = useId()

  const tabRefs = useRef<(HTMLButtonElement | null)[]>([])

  function handleTabKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number
  ) {
    let nextIndex: number

    switch (event.key) {
      case 'ArrowRight':
        nextIndex = (index + 1) % TABS.length
        break

      case 'ArrowLeft':
        nextIndex =
          (index - 1 + TABS.length) % TABS.length
        break

      case 'Home':
        nextIndex = 0
        break

      case 'End':
        nextIndex = TABS.length - 1
        break

      default:
        return
    }

    event.preventDefault()

    setActiveTab(TABS[nextIndex].id)

    tabRefs.current[nextIndex]?.focus()
  }

  return (
    <div className="more-statistics">
      <p className="more-statistics-description">
        Daily #{statistics.challengeNumber}
        {' · '}
        {prompt}
      </p>

      <div
        className="more-statistics-tabs"
        role="tablist"
        aria-label="Statistics views"
      >
        {TABS.map((tab, index) => (
          <button
            key={tab.id}
            ref={element => {
              tabRefs.current[index] = element
            }}
            type="button"
            role="tab"
            id={`${tabGroupId}-tab-${tab.id}`}
            aria-selected={activeTab === tab.id}
            aria-controls={`${tabGroupId}-panel-${tab.id}`}
            tabIndex={activeTab === tab.id ? 0 : -1}
            className="more-statistics-tab"
            onClick={() => setActiveTab(tab.id)}
            onKeyDown={event =>
              handleTabKeyDown(event, index)
            }
          >
            <StatisticsIcon variant={tab.icon} />
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {TABS.map(tab => (
        <section
          key={tab.id}
          role="tabpanel"
          id={`${tabGroupId}-panel-${tab.id}`}
          aria-labelledby={`${tabGroupId}-tab-${tab.id}`}
          className="more-statistics-panel"
          hidden={activeTab !== tab.id}
        >
          {activeTab === tab.id && (
            tab.id === 'personal' ? (
              <AnswerTimingChart
                timings={statistics.answerTimings ?? []}
              />
            ) : (
              <DailyStatistics
                statistics={statistics}
              />
            )
          )}
        </section>
      ))}

      <div className="more-statistics-actions">
        <button
          type="button"
          className="button button--primary button--full-width button--pressable"
          onClick={onBack}
        >
          Back to Results
        </button>

        <button
          type="button"
          className="button button--secondary button--full-width button--pressable"
          onClick={onClose}
        >
          View Answers
        </button>
      </div>
    </div>
  )
}

export default MoreStatistics