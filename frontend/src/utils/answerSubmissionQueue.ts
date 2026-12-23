export const MAX_PENDING_ANSWERS = 40

export const MAX_CONCURRENT_SUBMISSIONS = 4

export interface QueuedSubmission {
  readonly id: number
  readonly answer: string
  readonly submittedAt: number
}

interface SubmissionHandle<T> {
  readonly id: number
  readonly result: Promise<T | null>
}

interface PendingSubmission<T> {
  readonly submission: QueuedSubmission
  readonly resolve: (result: T | null) => void
}

export function createAnswerSubmissionQueue<T>() {
  const waiting: PendingSubmission<T>[] = []

  const inFlight =
    new Map<number, PendingSubmission<T>>()

  let nextId = 1

  function enqueue(
    answer: string,
    submittedAt = performance.now()
  ): SubmissionHandle<T> | null {
    const trimmedAnswer = answer.trim()

    if (
      !trimmedAnswer ||
      waiting.length + inFlight.size >= MAX_PENDING_ANSWERS
    ) {
      return null
    }

    const submission: QueuedSubmission = {
      id: nextId++,
      answer: trimmedAnswer,
      submittedAt
    }

    const result = new Promise<T | null>(resolve => {
      waiting.push({
        submission,
        resolve
      })
    })

    return {
      id: submission.id,
      result
    }
  }

  function beginNext(): QueuedSubmission | null {
    if (
      inFlight.size >= MAX_CONCURRENT_SUBMISSIONS ||
      waiting.length === 0
    ) {
      return null
    }

    const next = waiting.shift()!

    inFlight.set(
      next.submission.id,
      next
    )

    return next.submission
  }

  function complete(
    id: number,
    result: T | null
  ): boolean {
    const pending = inFlight.get(id)

    if (pending === undefined) {
      return false
    }

    inFlight.delete(id)

    pending.resolve(result)

    return true
  }

  function cancelWaiting(): readonly QueuedSubmission[] {
    const cancelled = waiting.splice(0)

    for (const pending of cancelled) {
      pending.resolve(null)
    }

    return cancelled.map(
      pending => pending.submission
    )
  }

  return {
    enqueue,
    beginNext,
    complete,
    cancelWaiting,

    get pendingCount() {
      return waiting.length + inFlight.size
    },

    get waitingCount() {
      return waiting.length
    },

    get inFlightCount() {
      return inFlight.size
    }
  }
}