import { describe, expect, it } from 'vitest'
import type { GameResult } from '../../src/types/game'
import { formatShareResults } from '../../src/utils/formatShareResults'

function createResult(
  correctCount: number,
  overrides: Partial<GameResult> = {}
): GameResult {
  return {
    challengeNumber: 42,
    targetCount: 10,
    status: 'completed',
    acceptedAnswers: Array.from(
      { length: correctCount },
      (_, index) => ({
        id: index + 1,
        name: `Answer ${index + 1}`,
        position: index + 1
      })
    ),
    elapsedTimeMs: 30_000,
    normalCompletionTimeMs: 30_000,
    hardCompletionTimeMs: null,
    ...overrides
  }
}

describe('formatShareResults', () => {
  it('formats a completed normal mode game', () => {
    const result = createResult(10)

    expect(formatShareResults(result)).toBe([
      'NameTendle #42',
      '',
      '✅ 10/10 answers',
      '⏱️ Normal: 00:30.00',
      '',
      'https://nametendle.onrender.com'
    ].join('\n'))
  })

  it('formats an unfinished normal mode game', () => {
    const result = createResult(4, {
      status: 'gave-up',
      normalCompletionTimeMs: null
    })

    expect(formatShareResults(result)).toBe([
      'NameTendle #42',
      '',
      '❌ 4/10 answers',
      '⏱️ Normal: Incomplete',
      '',
      'https://nametendle.onrender.com'
    ].join('\n'))
  })

  it('formats a completed hard mode game', () => {
    const result = createResult(20, {
      targetCount: 20,
      elapsedTimeMs: 90_000,
      hardCompletionTimeMs: 90_000
    })

    expect(formatShareResults(result)).toBe([
      'NameTendle #42',
      '',
      '✅ 20/20 answers',
      '⏱️ Normal: 00:30.00',
      '⏱️ Hard: 01:30.00',
      '',
      'https://nametendle.onrender.com'
    ].join('\n'))
  })

  it('formats a hard mode game that reached the normal milestone', () => {
    const result = createResult(14, {
      targetCount: 20,
      status: 'gave-up',
      elapsedTimeMs: 60_000
    })

    expect(formatShareResults(result)).toBe([
      'NameTendle #42',
      '',
      '🟨 14/20 answers',
      '⏱️ Normal: 00:30.00',
      '⏱️ Hard: Incomplete',
      '',
      'https://nametendle.onrender.com'
    ].join('\n'))
  })

  it('formats a hard mode game that did not reach the normal milestone', () => {
    const result = createResult(6, {
      targetCount: 20,
      status: 'gave-up',
      normalCompletionTimeMs: null
    })

    expect(formatShareResults(result)).toBe([
      'NameTendle #42',
      '',
      '❌ 6/20 answers',
      '⏱️ Normal: Incomplete',
      '⏱️ Hard: Incomplete',
      '',
      'https://nametendle.onrender.com'
    ].join('\n'))
  })
})