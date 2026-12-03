import { ApiError } from './ApiError'

interface RequestOptions {
  readonly method?: 'GET' | 'POST'
  readonly body?: object
  readonly sessionId?: string
  readonly signal?: AbortSignal
}

function getApiBaseUrl(): string {
  const value = import.meta.env.VITE_API_BASE_URL

  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error('VITE_API_BASE_URL is not configured.')
  }

  const url = new URL(value)

  if (
    url.protocol !== 'https:' ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  ) {
    throw new Error(
      'VITE_API_BASE_URL must be a valid HTTPS origin.'
    )
  }

  return url.origin
}

async function createApiError(
  response: Response,
  signal?: AbortSignal
): Promise<ApiError> {
  let message =
    response.statusText || `HTTP ${response.status}`

  let detail: string | undefined

  try {
    const problem: unknown = await response.json()

    if (typeof problem === 'object' && problem !== null) {
      if (
        'title' in problem &&
        typeof problem.title === 'string'
      ) {
        message = problem.title
      }

      if (
        'detail' in problem &&
        typeof problem.detail === 'string'
      ) {
        detail = problem.detail
      }
    }
  } catch (error) {
    if (signal?.aborted) {
      throw error
    }

    // Some HTTP error responses do not contain JSON.
    // In that case, retain the fallback message.
  }

  return new ApiError(
    response.status,
    message,
    detail
  )
}

export async function requestJson<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const headers = new Headers({
    Accept: 'application/json'
  })

  if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json')
  }

  if (options.sessionId !== undefined) {
    headers.set(
      'Authorization',
      `Bearer ${options.sessionId}`
    )
  }

  const response = await fetch(
    `${getApiBaseUrl()}${path}`,
    {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined
        ? undefined
        : JSON.stringify(options.body),
      signal: options.signal,
      credentials: 'omit',
      redirect: 'error'
    }
  )

  if (!response.ok) {
    throw await createApiError(
      response,
      options.signal
    )
  }

  const data: unknown = await response.json()

  return data as T
}