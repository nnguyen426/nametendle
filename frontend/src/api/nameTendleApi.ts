import type {
  ChallengeMetadataResponse,
  StartGameRequest,
  StartGameResponse,
  SubmitAnswerRequest,
  SubmitAnswerResponse,
  GameSessionResponse,
  SessionStatisticsResponse
} from '../types/api'
import { requestJson } from './httpClient'
import { ApiError } from './ApiError'

function withTimeZone(path: string): string {
  const timeZone =
    Intl.DateTimeFormat().resolvedOptions().timeZone ||
    'UTC'

  const query = new URLSearchParams({
    timeZone
  })

  return `${path}?${query.toString()}`
}

export function getTodayChallenge(
  signal?: AbortSignal
): Promise<ChallengeMetadataResponse> {
  return requestJson<ChallengeMetadataResponse>(
    withTimeZone('/api/challenges/today'),
    { signal }
  )
}

export async function waitForServerReady(
  signal?: AbortSignal
): Promise<void> {
  const response = await fetch('/health', {
    signal,
    cache: 'no-store',
    credentials: 'same-origin',
    redirect: 'error'
  })

  if (!response.ok) {
    throw new ApiError(
      response.status,
      'The server is not ready.'
    )
  }

  await response.text()
}

export function startGame(
  request: StartGameRequest,
  signal?: AbortSignal
): Promise<StartGameResponse> {
  return requestJson<StartGameResponse>(
    withTimeZone('/api/sessions'),
    {
      method: 'POST',
      body: request,
      signal
    }
  )
}

export function submitAnswer(
  sessionKey: string,
  request: SubmitAnswerRequest,
  signal?: AbortSignal
): Promise<SubmitAnswerResponse> {
  return requestJson<SubmitAnswerResponse>(
    '/api/sessions/answers',
    {
      method: 'POST',
      body: request,
      sessionKey,
      signal
    }
  )
}

export function getCurrentSession(
  sessionKey?: string,
  signal?: AbortSignal
): Promise<GameSessionResponse> {
  return requestJson<GameSessionResponse>(
    '/api/sessions/current',
    {
      sessionKey,
      signal
    }
  )
}

export function giveUp(
  sessionKey: string,
  signal?: AbortSignal
): Promise<GameSessionResponse> {
  return requestJson<GameSessionResponse>(
    '/api/sessions/give-up',
    {
      method: 'POST',
      sessionKey,
      signal
    }
  )
}

export function getStatistics(
  sessionKey: string,
  signal?: AbortSignal
): Promise<SessionStatisticsResponse> {
  return requestJson<SessionStatisticsResponse>(
    '/api/sessions/statistics',
    {
      sessionKey,
      signal
    }
  )
}