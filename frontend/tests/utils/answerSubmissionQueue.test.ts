import { describe, expect, it } from 'vitest'

import {
  createAnswerSubmissionQueue,
  MAX_PENDING_ANSWERS,
  MAX_CONCURRENT_SUBMISSIONS
} from '../../src/utils/answerSubmissionQueue'

describe('answerSubmissionQueue', () => {
  it('preserves answer submission order and timestamps', () => {
    const queue = createAnswerSubmissionQueue<string>()

    queue.enqueue(' Piano ', 1000)
    queue.enqueue('Guitar', 2000)

    expect(queue.beginNext()).toEqual({
      id: 1,
      answer: 'Piano',
      submittedAt: 1000
    })

    expect(queue.beginNext()).toEqual({
      id: 2,
      answer: 'Guitar',
      submittedAt: 2000
    })
  })

  it('rejects empty submissions', () => {
    const queue = createAnswerSubmissionQueue<string>()

    expect(queue.enqueue('')).toBeNull()
    expect(queue.enqueue('   ')).toBeNull()

    expect(queue.pendingCount).toBe(0)
  })

  it('limits the total number of pending answers', () => {
    const queue = createAnswerSubmissionQueue<string>()

    for (let i = 0; i < MAX_PENDING_ANSWERS; i++) {
      expect(
        queue.enqueue(`Answer ${i}`)
      ).not.toBeNull()
    }

    expect(queue.pendingCount)
      .toBe(MAX_PENDING_ANSWERS)

    expect(
      queue.enqueue('Additional answer')
    ).toBeNull()
  })

  it('limits the number of concurrent submissions', () => {
    const queue = createAnswerSubmissionQueue<string>()

    for (
      let i = 0;
      i < MAX_CONCURRENT_SUBMISSIONS + 1;
      i++
    ) {
      queue.enqueue(`Answer ${i}`)
    }

    for (
      let i = 0;
      i < MAX_CONCURRENT_SUBMISSIONS;
      i++
    ) {
      expect(queue.beginNext()).not.toBeNull()
    }

    expect(queue.beginNext()).toBeNull()
    expect(queue.waitingCount).toBe(1)

    queue.complete(1, 'correct')

    expect(queue.beginNext()).not.toBeNull()
    expect(queue.waitingCount).toBe(0)
  })

  it('handles responses completing out of order', async () => {
    const queue = createAnswerSubmissionQueue<string>()

    const first = queue.enqueue('Piano')!
    const second = queue.enqueue('Guitar')!

    queue.beginNext()
    queue.beginNext()

    queue.complete(second.id, 'correct')
    queue.complete(first.id, 'incorrect')

    expect(await first.result).toBe('incorrect')
    expect(await second.result).toBe('correct')
    expect(queue.pendingCount).toBe(0)
  })

  it('cancels waiting answers without cancelling active requests', async () => {
    const queue = createAnswerSubmissionQueue<string>()

    const first = queue.enqueue('Piano')!
    const second = queue.enqueue('Guitar')!

    queue.beginNext()

    const cancelled = queue.cancelWaiting()

    expect(cancelled).toHaveLength(1)
    expect(cancelled[0].answer).toBe('Guitar')

    expect(await second.result).toBeNull()

    expect(queue.inFlightCount).toBe(1)
    expect(queue.waitingCount).toBe(0)

    queue.complete(first.id, 'correct')

    expect(await first.result).toBe('correct')
    expect(queue.pendingCount).toBe(0)
  })
})