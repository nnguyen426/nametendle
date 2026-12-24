import type {
  GameHistoryEntry,
  HistorySession,
  PersonalGameHistory
} from '../types/history'
import type { SessionProgressResponse } from '../types/api'
import { calculateStreaks } from '../utils/calculateStreaks'
import {
  readLocalStorage,
  writeLocalStorage
} from './localStorage'

const STORAGE_KEY = 'nametendle:history:v1'
const LOCK_NAME = 'nametendle:game-history'

const HISTORY_CHANGED_EVENT =
  'nametendle:game-history-changed'

type GameStreaks = Pick<
  PersonalGameHistory,
  'currentStreak' | 'highestStreak'
>

let cachedStreaks: GameStreaks = {
  currentStreak: 0,
  highestStreak: 0
}

function isObject(
  value: unknown
): value is Record<string, unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value)
  )
}

function isNonNegativeInteger(
  value: unknown
): value is number {
  return (
    typeof value === 'number' &&
    Number.isSafeInteger(value) &&
    value >= 0
  )
}

function isNullableDuration(
  value: unknown
): value is number | null {
  return value === null || isNonNegativeInteger(value)
}

function isDateString(
  value: unknown
): value is string {
  if (
    typeof value !== 'string' ||
    !/^\d{4}-\d{2}-\d{2}$/.test(value)
  ) {
    return false
  }

  const date = new Date(value)

  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  )
}

function isTimestamp(
  value: unknown
): value is string {
  return (
    typeof value === 'string' &&
    Number.isFinite(Date.parse(value))
  )
}

function isGameHistoryEntry(
  value: unknown
): value is GameHistoryEntry {
  if (!isObject(value)) {
    return false
  }

  return (
    isNonNegativeInteger(value.challengeNumber) &&
    value.challengeNumber > 0 &&
    isDateString(value.scheduledDate) &&
    typeof value.prompt === 'string' &&
    (value.targetCount === 10 ||
      value.targetCount === 20) &&
    (
      value.status === 'active' ||
      value.status === 'completed' ||
      value.status === 'gave-up'
    ) &&
    isTimestamp(value.startedAt) &&
    (
      value.finishedAt === null ||
      isTimestamp(value.finishedAt)
    ) &&
    Array.isArray(value.acceptedAnswers) &&
    value.acceptedAnswers.length <= value.targetCount &&
    value.acceptedAnswers.every(
      answer => typeof answer === 'string'
    ) &&
    isNonNegativeInteger(value.elapsedTimeMs) &&
    isNullableDuration(value.normalCompletionTimeMs) &&
    isNullableDuration(value.hardCompletionTimeMs)
  )
}

function isPersonalGameHistory(
  value: unknown
): value is PersonalGameHistory {
  if (!isObject(value)) {
    return false
  }

  return (
    isNonNegativeInteger(value.currentStreak) &&
    isNonNegativeInteger(value.highestStreak) &&
    isDateString(value.asOfDate) &&
    Array.isArray(value.games) &&
    value.games.every(isGameHistoryEntry)
  )
}

export function getGameStreaks(): GameStreaks | null {
  const stored = readLocalStorage(
    STORAGE_KEY,
    isPersonalGameHistory
  )

  if (stored.status === 'unavailable') {
    return null
  }

  const currentStreak =
    stored.status === 'found'
      ? stored.value.currentStreak
      : 0

  const highestStreak =
    stored.status === 'found'
      ? stored.value.highestStreak
      : 0

  if (
    cachedStreaks.currentStreak !== currentStreak ||
    cachedStreaks.highestStreak !== highestStreak
  ) {
    cachedStreaks = {
      currentStreak,
      highestStreak
    }
  }

  return cachedStreaks
}

export function subscribeToGameHistory(
  onChange: () => void
): () => void {
  function handleStorage(event: StorageEvent) {
    if (
      event.key === STORAGE_KEY ||
      event.key === null
    ) {
      onChange()
    }
  }

  window.addEventListener(
    HISTORY_CHANGED_EVENT,
    onChange
  )

  window.addEventListener('storage', handleStorage)

  return () => {
    window.removeEventListener(
      HISTORY_CHANGED_EVENT,
      onChange
    )

    window.removeEventListener('storage', handleStorage)
  }
}

function shouldReplaceEntry(
  previous: GameHistoryEntry,
  next: GameHistoryEntry
): boolean {
  if (
    previous.challengeNumber !== next.challengeNumber ||
    previous.startedAt !== next.startedAt ||
    previous.status !== 'active'
  ) {
    return false
  }

  if (
    next.acceptedAnswers.length <
    previous.acceptedAnswers.length
  ) {
    return false
  }

  return (
    next.status !== 'active' ||
    next.acceptedAnswers.length >
      previous.acceptedAnswers.length ||
    next.elapsedTimeMs >= previous.elapsedTimeMs
  )
}

async function updateGameHistory(
  date: string,
  entry?: GameHistoryEntry
): Promise<boolean> {
  function update(): boolean {
    const stored = readLocalStorage(
      STORAGE_KEY,
      isPersonalGameHistory
    )

    if (stored.status === 'unavailable') {
      return false
    }

    const previous =
      stored.status === 'found' ? stored.value : null

    const games = [...(previous?.games ?? [])]

    if (entry !== undefined) {
      const existingIndex = games.findIndex(
        game => game.scheduledDate === entry.scheduledDate
      )

      if (existingIndex === -1) {
        games.push(entry)
      } else if (
        shouldReplaceEntry(
          games[existingIndex],
          entry
        )
      ) {
        games[existingIndex] = entry
      }
    }

    games.sort((a, b) =>
      a.scheduledDate.localeCompare(b.scheduledDate)
    )

    const asOfDate =
      previous && previous.asOfDate > date
        ? previous.asOfDate
        : date

    const streaks = calculateStreaks(
      games,
      asOfDate
    )

    const history: PersonalGameHistory = {
      ...streaks,
      asOfDate,
      games
    }

    const saved = writeLocalStorage(
      STORAGE_KEY,
      history
    )

    if (saved) {
      window.dispatchEvent(
        new Event(HISTORY_CHANGED_EVENT)
      )
    }

    return saved
  }

  try {
    if (navigator.locks) {
      return await navigator.locks.request(
        LOCK_NAME,
        update
      )
    }

    return update()
  } catch {
    return false
  }
}

export function refreshGameHistory(
  today: string
): Promise<boolean> {
  if (!isDateString(today)) {
    return Promise.resolve(false)
  }

  return updateGameHistory(today)
}

export async function recordGameProgress(
  session: HistorySession,
  progress: SessionProgressResponse | null = null
): Promise<boolean> {
  if (progress?.sessionStatus === 'expired') {
    return false
  }

  const startedAt = new Date(session.startedAt)

  if (!Number.isFinite(startedAt.getTime())) {
    return false
  }

  const scheduledDate = session.scheduledDate

  if (!isDateString(scheduledDate)) {
    return false
  }

  const entry: GameHistoryEntry = {
    challengeNumber: session.challengeNumber,
    scheduledDate,
    prompt: session.prompt,
    targetCount: session.targetCount,
    status: progress?.sessionStatus ?? 'active',
    startedAt: session.startedAt,
    finishedAt: progress?.finishedAt ?? null,
    acceptedAnswers:
      progress?.acceptedAnswers.map(answer => answer.name)
        ?? [],
    elapsedTimeMs: progress?.elapsedTimeMs ?? 0,
    normalCompletionTimeMs:
      progress?.normalCompletionTimeMs ?? null,
    hardCompletionTimeMs:
      progress?.hardCompletionTimeMs ?? null
  }

  if (!isGameHistoryEntry(entry)) {
    return false
  }

  return updateGameHistory(
    scheduledDate,
    entry
  )
}