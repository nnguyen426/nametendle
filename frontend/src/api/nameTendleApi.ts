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

export function getTodayChallenge(
  signal?: AbortSignal
): Promise<ChallengeMetadataResponse> {
  return requestJson<ChallengeMetadataResponse>(
    '/api/challenges/today',
    { signal }
  )
}

export function startGame(
  request: StartGameRequest,
  signal?: AbortSignal
): Promise<StartGameResponse> {
  return requestJson<StartGameResponse>(
    '/api/sessions',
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