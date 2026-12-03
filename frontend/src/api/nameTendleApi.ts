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
  sessionId: string,
  request: SubmitAnswerRequest,
  signal?: AbortSignal
): Promise<SubmitAnswerResponse> {
  return requestJson<SubmitAnswerResponse>(
    '/api/sessions/answers',
    {
      method: 'POST',
      body: request,
      sessionId,
      signal
    }
  )
}

export function getCurrentSession(
  sessionId: string,
  signal?: AbortSignal
): Promise<GameSessionResponse> {
  return requestJson<GameSessionResponse>(
    '/api/sessions/current',
    {
      sessionId,
      signal
    }
  )
}

export function giveUp(
  sessionId: string,
  signal?: AbortSignal
): Promise<GameSessionResponse> {
  return requestJson<GameSessionResponse>(
    '/api/sessions/give-up',
    {
      method: 'POST',
      sessionId,
      signal
    }
  )
}

export function getStatistics(
  sessionId: string,
  signal?: AbortSignal
): Promise<SessionStatisticsResponse> {
  return requestJson<SessionStatisticsResponse>(
    '/api/sessions/statistics',
    {
      sessionId,
      signal
    }
  )
}