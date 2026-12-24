import { useMemo, useState } from 'react'
import type { AnswerTimingResponse } from '../../types/api'
import {
  createAnswerTimingChart,
  TIMING_CHART
} from '../../utils/answerTimingChart'
import { formatAnswerTiming } from '../../utils/formatAnswerTiming'
import './AnswerTimingChart.css'

interface AnswerTimingChartProps {
  timings: readonly AnswerTimingResponse[]
}

const AXIS_POSITIONS = [1, 5, 10, 15, 20]

function AnswerTimingChart({
  timings
}: AnswerTimingChartProps) {
  const [activePosition, setActivePosition] =
    useState<number | null>(null)

  const chart = useMemo(
    () => createAnswerTimingChart(timings),
    [timings]
  )

  const activePoint = chart.points.find(
    point => point.position === activePosition
  )

  const hasPersonalData = chart.points.some(
    point => point.personalIntervalMs !== null
  )

  const hasAverageData = chart.points.some(
    point => point.averageIntervalMs !== null
  )

  const hasCappedValues = chart.points.some(point =>
    (point.personalIntervalMs ?? 0) >
      TIMING_CHART.maximumDisplayMs ||
    (point.averageIntervalMs ?? 0) >
      TIMING_CHART.maximumDisplayMs
  )

  const pointWidth =
    (TIMING_CHART.right - TIMING_CHART.left) /
    (TIMING_CHART.answerCount - 1)

  return (
    <figure
      className="answer-timing-chart"
      aria-label="Answer timing comparison"
    >
      <figcaption className="answer-timing-title">
        Time per correct answer
      </figcaption>

      {!hasPersonalData && !hasAverageData ? (
        <p className="answer-timing-note">
          No answer timing data available yet.
        </p>
      ) : (
        <>
          <div
            className="answer-timing-plot"
            onPointerLeave={() => setActivePosition(null)}
          >
            <svg
              viewBox={`0 0 ${TIMING_CHART.width} ${TIMING_CHART.height}`}
              className="answer-timing-svg"
              role="img"
              aria-label="Personal and average answer times"
            >
              {chart.ticksMs.map(tick => {
                const y =
                  TIMING_CHART.bottom -
                  tick / chart.axisMaximumMs *
                    (TIMING_CHART.bottom - TIMING_CHART.top)

                return (
                  <g key={tick}>
                    <line
                      x1={TIMING_CHART.left}
                      x2={TIMING_CHART.right}
                      y1={y}
                      y2={y}
                      className="answer-timing-gridline"
                    />

                    <text
                      x={TIMING_CHART.left - 5}
                      y={y + 4}
                      textAnchor="end"
                      className="answer-timing-axis-label"
                    >
                      {tick / 1000}s
                    </text>
                  </g>
                )
              })}

              {chart.points
                .filter(point =>
                  AXIS_POSITIONS.includes(point.position)
                )
                .map(point => (
                  <text
                    key={point.position}
                    x={point.x}
                    y={TIMING_CHART.bottom + 16}
                    textAnchor="middle"
                    className="answer-timing-axis-label"
                  >
                    {point.position}
                  </text>
                ))}

              <text
                x={(TIMING_CHART.left + TIMING_CHART.right) / 2}
                y={TIMING_CHART.height - 3}
                textAnchor="middle"
                className="answer-timing-axis-label"
              >
                Answer number
              </text>

              {activePoint && (
                <line
                  x1={activePoint.x}
                  x2={activePoint.x}
                  y1={TIMING_CHART.top}
                  y2={TIMING_CHART.bottom}
                  className="answer-timing-active-line"
                />
              )}

              <path
                d={chart.averagePath}
                className="answer-timing-line answer-timing-line--average"
              />

              <path
                d={chart.personalPath}
                className="answer-timing-line answer-timing-line--personal"
              />

              {chart.points.map(point => (
                <g key={point.position}>
                  {point.averageY !== null && (
                    <circle
                      cx={point.x}
                      cy={point.averageY}
                      r={3}
                      className="answer-timing-point--average"
                    />
                  )}

                  {point.personalY !== null && (
                    <circle
                      cx={point.x}
                      cy={point.personalY}
                      r={3}
                      className="answer-timing-point--personal"
                    />
                  )}

                  {(point.personalIntervalMs ?? 0) >
                    TIMING_CHART.maximumDisplayMs && (
                    <path
                      d={`M ${point.x} ${TIMING_CHART.top - 7}
                          L ${point.x - 5} ${TIMING_CHART.top + 2}
                          L ${point.x + 5} ${TIMING_CHART.top + 2}
                          Z`}
                      className="answer-timing-point--personal"
                    />
                  )}

                  {(point.averageIntervalMs ?? 0) >
                    TIMING_CHART.maximumDisplayMs && (
                    <path
                      d={`M ${point.x} ${TIMING_CHART.top - 7}
                          L ${point.x - 5} ${TIMING_CHART.top + 2}
                          L ${point.x + 5} ${TIMING_CHART.top + 2}
                          Z`}
                      className="answer-timing-point--average"
                    />
                  )}
                </g>
              ))}
            </svg>

            <div
              className="answer-timing-hit-areas"
              style={{
                left: `${
                  (TIMING_CHART.left - pointWidth / 2) /
                  TIMING_CHART.width * 100
                }%`,
                width: `${
                  pointWidth *
                  TIMING_CHART.answerCount /
                  TIMING_CHART.width * 100
                }%`,
                top: `${
                  TIMING_CHART.top /
                  TIMING_CHART.height * 100
                }%`,
                height: `${
                  (TIMING_CHART.bottom - TIMING_CHART.top) /
                  TIMING_CHART.height * 100
                }%`
              }}
            >
              {chart.points.map(point => (
                <button
                  key={point.position}
                  type="button"
                  className="answer-timing-hit-area"
                  aria-label={`Answer #${point.position}`}
                  disabled={
                    point.personalAnswer === null &&
                    point.personalIntervalMs === null &&
                    point.averageIntervalMs === null
                  }
                  onPointerEnter={() =>
                    setActivePosition(point.position)
                  }
                  onFocus={() =>
                    setActivePosition(point.position)
                  }
                  onBlur={() =>
                    setActivePosition(null)
                  }
                  onClick={() =>
                    setActivePosition(point.position)
                  }
                />
              ))}
            </div>

            {activePoint && (
              <div
                role="tooltip"
                className="answer-timing-tooltip"
                style={{
                  left: `clamp(
                    0px,
                    calc(${activePoint.x / TIMING_CHART.width * 100}% - 88px),
                    calc(100% - 176px)
                  )`
                }}
              >
                <strong>
                  Answer #{activePoint.position}
                  {activePoint.personalAnswer !== null &&
                    ` — ${activePoint.personalAnswer}`}
                </strong>

                <div className="answer-timing-tooltip-row">
                  <span>Your time</span>

                  <span>
                    {formatAnswerTiming(
                      activePoint.personalIntervalMs
                    )}
                  </span>
                </div>

                <div className="answer-timing-tooltip-row">
                  <span>Average time</span>

                  <span>
                    {formatAnswerTiming(
                      activePoint.averageIntervalMs
                    )}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="answer-timing-legend">
            <span>
              <span
                className="answer-timing-legend-line answer-timing-legend-line--personal"
                aria-hidden="true"
              />
              Your time
            </span>

            <span>
              <span
                className="answer-timing-legend-line answer-timing-legend-line--average"
                aria-hidden="true"
              />
              Other players' average
            </span>
          </div>

          {!hasAverageData && (
            <p className="answer-timing-note">
              No other player timings available yet.
            </p>
          )}

          {hasCappedValues && (
            <p className="answer-timing-note">
              ▲ Times above 60 seconds exceed the
              displayed graph range.
            </p>
          )}
        </>
      )}
    </figure>
  )
}

export default AnswerTimingChart