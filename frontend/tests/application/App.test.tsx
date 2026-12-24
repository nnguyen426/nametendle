import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within
} from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest'
import App from '../../src/App'
import { loadGameSettings } from '../../src/storage/gameSettingsStorage'
import type {
  SessionProgressResponse,
  StartGameResponse,
  SubmissionStatus,
  SubmitAnswerResponse
} from '../../src/types/api'
import type { PersonalGameHistory } from '../../src/types/history'
import type { TargetCount } from '../../src/types/game'
import { createSessionResponse } from '../fixtures/sessionFixtures'
import { createStatistics } from '../fixtures/statisticsFixtures'
import { installDialogMocks } from '../mocks/dialogMocks'
import { createDeferredPromise } from '../fixtures/deferredPromise'

const HISTORY_KEY = 'nametendle:history:v1'

const TODAY = {
  number: 42,
  scheduledDate: '2026-12-09'
}

const TOMORROW = {
  number: 43,
  scheduledDate: '2026-12-10'
}

const routes = {
  today: vi.fn<() => Promise<Response>>(),
  current: vi.fn<() => Promise<Response>>(),
  start: vi.fn<() => Promise<Response>>(),
  submit: vi.fn<() => Promise<Response>>(),
  giveUp: vi.fn<() => Promise<Response>>(),
  statistics: vi.fn<() => Promise<Response>>(),
  health: vi.fn<() => Promise<Response>>()
}

const fetchMock = vi.fn<typeof fetch>()

let dialogMocks: ReturnType<typeof installDialogMocks>

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json'
    }
  })
}

function createStartResponse(
  targetCount: TargetCount = 10,
  overrides: Partial<StartGameResponse> = {}
): StartGameResponse {
  return {
    sessionKey: 'test-session-key',
    challengeNumber: 42,
    scheduledDate: '2026-12-09',
    prompt: 'Musical Instruments',
    targetCount,
    startedAt: '2026-12-09T12:00:00Z',
    expiresAt: '2026-12-10T12:00:00Z',
    elapsedTimeMs: 0,
    ...overrides
  }
}

function createSubmission(
  count: number,
  status: SubmissionStatus = 'correct',
  overrides: Partial<SessionProgressResponse> = {}
): SubmitAnswerResponse {
  return {
    ...createSessionResponse(count, overrides),
    status
  }
}

function readHistory(): PersonalGameHistory {
  const raw = localStorage.getItem(HISTORY_KEY)

  if (raw === null) {
    throw new Error('Personal history was not saved')
  }

  return JSON.parse(raw) as PersonalGameHistory
}

function getRequestUrl(input: RequestInfo | URL): URL {
  const path = input instanceof Request
    ? input.url
    : String(input)

  return new URL(path, window.location.origin)
}

function requestsFor(path: string) {
  return fetchMock.mock.calls.filter(
    ([input]) => getRequestUrl(input).pathname === path
  )
}

function answerInput() {
  return screen.getByRole('textbox', {
    name: 'Your answer'
  })
}

function submitInput(answer: string) {
  fireEvent.change(answerInput(), {
    target: {
      value: answer
    }
  })

  fireEvent.click(
    screen.getByRole('button', {
      name: 'Submit'
    })
  )
}

async function startNormalGame() {
  const user = userEvent.setup()

  render(<App />)

  await user.click(
    await screen.findByRole('button', {
      name: 'Start Game'
    })
  )

  await screen.findByRole('heading', {
    name: 'Musical Instruments'
  })

  return user
}

beforeEach(() => {
  for (const route of Object.values(routes)) {
    route.mockReset()
  }

  fetchMock.mockReset()

  // Fix the local calendar date while retaining
  // real timers for React and user-event.
  vi.setSystemTime(
    new Date(2026, 11, 9, 12, 0, 0)
  )

  dialogMocks = installDialogMocks()

  // Disable the optional delay before opening results.
  vi.stubGlobal(
    'matchMedia',
    vi.fn().mockReturnValue({
      matches: true
    })
  )

  routes.today.mockImplementation(async () =>
    json(TODAY)
  )

  routes.current.mockImplementation(async () =>
    json({
      title: 'Session unavailable'
    }, 401)
  )

  routes.start.mockImplementation(async () =>
    json(createStartResponse())
  )

  routes.statistics.mockImplementation(async () =>
    json(createStatistics())
  )

  routes.health.mockImplementation(async () =>
    new Response('Healthy')
  )

  fetchMock.mockImplementation(async (input, options) => {
    const url = getRequestUrl(input)
    const method = options?.method ?? 'GET'

    switch (`${method} ${url.pathname}`) {
      case 'GET /api/challenges/today':
        return routes.today()

      case 'GET /api/sessions/current':
        return routes.current()

      case 'POST /api/sessions':
        return routes.start()

      case 'POST /api/sessions/answers':
        return routes.submit()

      case 'POST /api/sessions/give-up':
        return routes.giveUp()

      case 'GET /api/sessions/statistics':
        return routes.statistics()

      case 'GET /health':
        return routes.health()

      default:
        throw new Error(
          `Unexpected request: ${method} ${url.pathname}`
        )
    }
  })

  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  cleanup()
  dialogMocks.restore()

  delete document.documentElement.dataset.theme
})

describe('App gameplay', () => {
  it('completes a normal game and saves the final result', async () => {
    const completed = createSessionResponse(10)

    routes.statistics.mockImplementation(async () =>
      json(createStatistics({
        answerPopularity:
          completed.acceptedAnswers.map(answer => ({
            ...answer,
            normalCount: 5,
            hardCount: 2,
            overallCount: 5,
            normalPopularityPercent: 50,
            hardPopularityPercent: 40,
            overallPopularityPercent: 50
          }))
      }))
    )

    for (let count = 1; count <= 10; count++) {
      routes.submit.mockImplementationOnce(async () =>
        json(createSubmission(count))
      )
    }

    const user = await startNormalGame()

    expect(
      screen.getByText('Name 10')
    ).toBeInTheDocument()

    expect(answerInput()).toBeEnabled()

    expect(
      screen.getByRole('progressbar')
    ).toHaveAttribute('aria-valuenow', '0')

    // Verify the actual start request.
    const startRequests = requestsFor('/api/sessions')

    expect(startRequests).toHaveLength(1)

    const [startInput, startOptions] = startRequests[0]

    expect(
      getRequestUrl(startInput).searchParams.get('timeZone')
    ).toBe(
      Intl.DateTimeFormat().resolvedOptions().timeZone ||
      'UTC'
    )

    expect(
      JSON.parse(String(startOptions?.body))
    ).toEqual({
      challengeNumber: 42,
      targetCount: 10
    })

    expect(startOptions?.credentials)
      .toBe('same-origin')

    // Play the entire game.
    for (let count = 1; count <= 10; count++) {
      submitInput(`Answer ${count}`)

      await waitFor(() => {
        expect(
          screen.getByRole('progressbar')
        ).toHaveAttribute(
          'aria-valuenow',
          String(count)
        )

        expect(answerInput()).toHaveValue('')
      })
    }

    expect(routes.submit)
      .toHaveBeenCalledTimes(10)

    const submissions = requestsFor(
      '/api/sessions/answers'
    )

    const [, firstOptions] = submissions[0]

    expect(
      new Headers(firstOptions?.headers)
        .get('X-Game-Session')
    ).toBe('test-session-key')

    expect(
      JSON.parse(String(firstOptions?.body))
    ).toEqual({
      answer: 'Answer 1'
    })

    expect(answerInput()).toBeDisabled()

    expect(
      screen.getByText('Challenge complete!')
    ).toBeInTheDocument()

    const results = await screen.findByRole(
      'dialog',
      { name: 'Great job!' }
    )

    expect(
      within(results).getByText('00:30.00')
    ).toBeInTheDocument()

    await waitFor(() => {
      expect(
        within(results).getByText(
          '10 completed · 2 unfinished'
        )
      ).toBeInTheDocument()
    })

    expect(routes.statistics)
      .toHaveBeenCalledOnce()

    await user.click(
      within(results).getByRole('button', {
        name: 'View Answers'
      })
    )

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog')
      ).not.toBeInTheDocument()
    })

    const answerSlots = screen.getAllByRole('listitem')

    expect(answerSlots).toHaveLength(10)

    expect(
      within(answerSlots[0]).getByText('50%')
    ).toBeInTheDocument()

    expect(
      within(answerSlots[0]).getByText('5 players')
    ).toBeInTheDocument()

    await waitFor(() => {
      const history = readHistory()

      expect(history.currentStreak).toBe(1)
      expect(history.highestStreak).toBe(1)
      expect(history.games).toHaveLength(1)

      expect(history.games[0]).toMatchObject({
        challengeNumber: 42,
        scheduledDate: '2026-12-09',
        status: 'completed',
        normalCompletionTimeMs: 30_000,
        hardCompletionTimeMs: null
      })

      expect(history.games[0].acceptedAnswers)
        .toHaveLength(10)
    })
  })

  it('starts hard mode with the selected settings', async () => {
    const user = userEvent.setup()

    routes.start.mockImplementation(async () =>
      json(createStartResponse(20))
    )

    render(<App />)

    await screen.findByRole('button', {
      name: 'Start Game'
    })

    await user.click(
      screen.getByRole('switch', {
        name: 'Hard Mode'
      })
    )

    await user.click(
      screen.getByRole('switch', {
        name: 'Hide Timer'
      })
    )

    await user.click(
      screen.getByRole('switch', {
        name: 'Dark Mode'
      })
    )

    expect(
      document.documentElement
    ).toHaveAttribute('data-theme', 'dark')

    expect(loadGameSettings()).toEqual({
      targetCount: 20,
      hideTimer: true,
      darkMode: true
    })

    await user.click(
      screen.getByRole('button', {
        name: 'Start Hard Mode'
      })
    )

    await screen.findByRole('heading', {
      name: 'Musical Instruments'
    })

    expect(
      screen.getByText('Name 20')
    ).toBeInTheDocument()

    expect(
      screen.getAllByRole('listitem')
    ).toHaveLength(20)

    expect(
      screen.getByRole('progressbar')
    ).toHaveAttribute('aria-valuemax', '20')

    // Only the daily countdown remains visible.
    expect(
      screen.getAllByRole('timer')
    ).toHaveLength(1)

    const [, options] =
      requestsFor('/api/sessions')[0]

    expect(
      JSON.parse(String(options?.body))
    ).toEqual({
      challengeNumber: 42,
      targetCount: 20
    })
  })

  it('handles incorrect, correct and duplicate answers', async () => {
    routes.submit
      .mockImplementationOnce(async () =>
        json(createSubmission(0, 'incorrect'))
      )
      .mockImplementationOnce(async () =>
        json(createSubmission(1, 'correct'))
      )
      .mockImplementationOnce(async () =>
        json(createSubmission(1, 'duplicate'))
      )

    await startNormalGame()

    submitInput('Invalid answer')

    expect(
      await screen.findByText(
        '"Invalid answer" - Answer not accepted'
      )
    ).toBeInTheDocument()

    // The input clears immediately so the player can continue.
    expect(answerInput())
      .toHaveValue('')

    expect(
      screen.getByRole('progressbar')
    ).toHaveAttribute('aria-valuenow', '0')

    submitInput('Answer 1')

    expect(
      await screen.findByText('Correct!')
    ).toBeInTheDocument()

    expect(answerInput()).toHaveValue('')

    expect(
      screen.getByRole('progressbar')
    ).toHaveAttribute('aria-valuenow', '1')

    submitInput('Answer 1')

    expect(
      await screen.findByText(
        '"Answer 1" - Already submitted'
      )
    ).toBeInTheDocument()

    expect(answerInput()).toHaveValue('')

    expect(
      screen.getByRole('progressbar')
    ).toHaveAttribute('aria-valuenow', '1')

    expect(routes.submit)
      .toHaveBeenCalledTimes(3)

    expect(routes.statistics)
      .not.toHaveBeenCalled()

    expect(readHistory().games[0].acceptedAnswers)
      .toEqual(['Answer 1'])
  })

  it('allows continued typing and submission while responses are pending', async () => {
    const firstRequest =
      createDeferredPromise<Response>()

    const secondRequest =
      createDeferredPromise<Response>()

    routes.submit
      .mockReturnValueOnce(firstRequest.promise)
      .mockReturnValueOnce(secondRequest.promise)

    await startNormalGame()

    submitInput('Invalid answer')

    expect(answerInput()).toHaveValue('')
    expect(answerInput()).toBeEnabled()

    // Submit another answer before the first response arrives.
    submitInput('Answer 1')

    expect(answerInput()).toHaveValue('')

    expect(routes.submit).toHaveBeenCalledTimes(2)

    // Begin typing a third answer.
    fireEvent.change(answerInput(), {
      target: {
        value: 'Answer 2'
      }
    })

    await act(async () => {
      firstRequest.resolve(
        json(createSubmission(0, 'incorrect'))
      )
    })

    expect(
      await screen.findByText(
        '"Invalid answer" - Answer not accepted'
      )
    ).toBeInTheDocument()

    expect(answerInput()).toHaveValue('Answer 2')

    await act(async () => {
      secondRequest.resolve(
        json(createSubmission(1))
      )
    })

    expect(
      await screen.findByText('Correct!')
    ).toBeInTheDocument()

    expect(answerInput()).toHaveValue('Answer 2')

    expect(
      screen.getByRole('progressbar')
    ).toHaveAttribute('aria-valuenow', '1')
  })

  it('allows cancelling a give-up request before confirming it', async () => {
    routes.giveUp.mockImplementation(async () =>
      json(createSessionResponse(0, {
        sessionStatus: 'gave-up',
        elapsedTimeMs: 15_000,
        finishedAt: '2026-12-09T12:00:15Z'
      }))
    )

    const user = await startNormalGame()

    await user.click(
      screen.getByRole('button', {
        name: 'Give up'
      })
    )

    const confirmation = screen.getByRole(
      'dialog',
      { name: 'Give up?' }
    )

    await user.click(
      within(confirmation).getByRole('button', {
        name: 'Keep playing'
      })
    )

    await waitFor(() => {
      expect(confirmation)
        .not.toHaveAttribute('open')
    })

    expect(routes.giveUp)
      .not.toHaveBeenCalled()

    expect(answerInput()).toBeEnabled()

    await user.click(
      screen.getByRole('button', {
        name: 'Give up'
      })
    )

    await user.click(
      within(
        screen.getByRole('dialog', {
          name: 'Give up?'
        })
      ).getByRole('button', {
        name: 'Give up'
      })
    )

    const results = await screen.findByRole(
      'dialog',
      { name: 'Nice try!' }
    )

    expect(
      within(results).getByText(
        'You found 0 out of 10 answers.'
      )
    ).toBeInTheDocument()

    expect(routes.giveUp)
      .toHaveBeenCalledOnce()

    expect(answerInput()).toBeDisabled()

    expect(
      screen.getByText('Challenge ended.')
    ).toBeInTheDocument()

    expect(readHistory().games[0].status)
      .toBe('gave-up')

    expect(readHistory().currentStreak)
      .toBe(0)
  })

  it('hides the prompt and disables gameplay until the countdown finishes', async () => {
    vi.spyOn(performance, 'now')
      .mockReturnValue(100_000)

    routes.start.mockImplementation(async () =>
      json(createStartResponse(10, {
        startedAt: '2026-12-09T12:00:03Z',
        timing: {
          requestReceivedAt: '2026-12-09T12:00:00Z',
          responseCreatedAt: '2026-12-09T12:00:00Z'
        }
      }))
    )

    render(<App />)

    const startButton = await screen.findByRole(
      'button',
      { name: 'Start Game' }
    )

    await waitFor(() => {
      expect(startButton).toBeEnabled()
    })

    fireEvent.click(startButton)

    expect(
      await screen.findByRole('heading', {
        name: 'Get ready!'
      })
    ).toBeInTheDocument()

    const countdown = screen.getByRole('status', {
      name: 'Starting countdown'
    })

    expect(countdown).toHaveTextContent('3')

    expect(
      screen.queryByRole('heading', {
        name: 'Musical Instruments'
      })
    ).not.toBeInTheDocument()

    expect(answerInput()).toBeDisabled()

    expect(
      screen.getByRole('button', { name: 'Submit' })
    ).toBeDisabled()

    expect(
      screen.getByRole('button', { name: 'Give up' })
    ).toBeDisabled()

    // Verify that the health check precedes session creation.
    const requestPaths = fetchMock.mock.calls.map(
      ([input]) => getRequestUrl(input).pathname
    )

    expect(requestPaths).toContain('/health')

    expect(requestPaths.indexOf('/health'))
      .toBeLessThan(requestPaths.indexOf('/api/sessions'))

    vi.mocked(performance.now)
      .mockReturnValue(101_100)

    await waitFor(() => {
      expect(countdown).toHaveTextContent('2')
    })

    vi.mocked(performance.now)
      .mockReturnValue(102_100)

    await waitFor(() => {
      expect(countdown).toHaveTextContent('1')
    })

    // Reach the scheduled starting time.
    vi.mocked(performance.now)
      .mockReturnValue(103_000)

    expect(
      await screen.findByRole('heading', {
        name: 'Musical Instruments'
      })
    ).toBeInTheDocument()

    expect(
      screen.queryByRole('status', {
        name: 'Starting countdown'
      })
    ).not.toBeInTheDocument()

    expect(answerInput()).toBeEnabled()
    expect(answerInput()).toHaveFocus()
  })

  it('starts a game when the server warmup request is blocked', async () => {
    routes.health.mockRejectedValueOnce(
      new TypeError('Network request blocked')
    )

    await startNormalGame()

    expect(routes.health).toHaveBeenCalledOnce()
    expect(routes.start).toHaveBeenCalledOnce()

    expect(
      screen.getByRole('heading', {
        name: 'Musical Instruments'
      })
    ).toBeInTheDocument()
  })
})

describe('App session recovery', () => {
  it('resumes an active hard mode game after refreshing', async () => {
    const session = createSessionResponse(3, {
      targetCount: 20
    })

    routes.current.mockImplementation(async () =>
      json(session)
    )

    render(<App />)

    await screen.findByRole('heading', {
      name: 'Musical Instruments'
    })

    expect(
      screen.getByText('Name 20')
    ).toBeInTheDocument()

    expect(
      screen.getByRole('progressbar')
    ).toHaveAttribute('aria-valuenow', '3')

    expect(
      screen.getByRole('progressbar')
    ).toHaveAttribute('aria-valuemax', '20')

    expect(
      screen.getByText('Answer 1')
    ).toBeInTheDocument()

    expect(
      screen.getByText('Answer 3')
    ).toBeInTheDocument()

    expect(answerInput()).toBeEnabled()

    expect(routes.start)
      .not.toHaveBeenCalled()

    expect(routes.statistics)
      .not.toHaveBeenCalled()

    expect(readHistory().games[0]).toMatchObject({
      targetCount: 20,
      status: 'active',
      elapsedTimeMs: 9000
    })
  })

  it('restores a completed game without automatically reopening results', async () => {
    const user = userEvent.setup()

    routes.current.mockImplementation(async () =>
      json(createSessionResponse(10))
    )

    render(<App />)

    expect(
      await screen.findByText('Challenge complete!')
    ).toBeInTheDocument()

    expect(answerInput()).toBeDisabled()

    expect(
      screen.getByRole('progressbar')
    ).toHaveAttribute('aria-valuenow', '10')

    expect(
      screen.queryByRole('dialog')
    ).not.toBeInTheDocument()

    expect(routes.start)
      .not.toHaveBeenCalled()

    await user.click(
      screen.getByRole('button', {
        name: 'View Results'
      })
    )

    expect(
      await screen.findByRole('dialog', {
        name: 'Great job!'
      })
    ).toBeInTheDocument()

    expect(readHistory().currentStreak).toBe(1)
    expect(readHistory().games).toHaveLength(1)
  })

  it('recovers a game when the start response is lost', async () => {
    const user = userEvent.setup()

    routes.start.mockRejectedValueOnce(
      new TypeError('Connection interrupted')
    )

    routes.current
      .mockImplementationOnce(async () =>
        json({ title: 'No session' }, 401)
      )
      .mockImplementationOnce(async () =>
        json(createSessionResponse(0))
      )

    render(<App />)

    await user.click(
      await screen.findByRole('button', {
        name: 'Start Game'
      })
    )

    expect(
      await screen.findByRole('heading', {
        name: 'Musical Instruments'
      })
    ).toBeInTheDocument()

    expect(answerInput()).toBeEnabled()

    expect(routes.start)
      .toHaveBeenCalledOnce()

    expect(routes.current)
      .toHaveBeenCalledTimes(2)

    expect(
      screen.getByRole('progressbar')
    ).toHaveAttribute('aria-valuenow', '0')

    expect(
      screen.queryByRole('alert')
    ).not.toBeInTheDocument()
  })

  it('blocks gameplay until a failed synchronization is retried', async () => {
    routes.submit.mockRejectedValueOnce(
      new TypeError('Connection interrupted')
    )

    routes.current
      .mockImplementationOnce(async () =>
        json({ title: 'No session' }, 401)
      )
      .mockRejectedValueOnce(
        new TypeError('Still disconnected')
      )
      .mockImplementationOnce(async () =>
        json(createSessionResponse(1))
      )

    const user = await startNormalGame()

    submitInput('Answer 1')

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent(
      'Unable to synchronize your game.'
    )

    expect(answerInput()).toBeDisabled()

    expect(
      screen.getByRole('button', {
        name: 'Submit'
      })
    ).toBeDisabled()

    expect(
      screen.getByRole('button', {
        name: 'Give up'
      })
    ).toBeDisabled()

    await user.click(
      screen.getByRole('button', {
        name: 'Retry connection'
      })
    )

    expect(
      await screen.findByText(
        /Game progress refreshed/
      )
    ).toBeInTheDocument()

    expect(answerInput()).toBeEnabled()

    expect(
      screen.getByRole('progressbar')
    ).toHaveAttribute('aria-valuenow', '1')

    expect(
      screen.queryByRole('alert')
    ).not.toBeInTheDocument()

    expect(
      screen.queryByRole('button', {
        name: 'Retry connection'
      })
    ).not.toBeInTheDocument()

    expect(routes.submit)
      .toHaveBeenCalledOnce()

    expect(routes.current)
      .toHaveBeenCalledTimes(3)

    expect(readHistory().games[0].acceptedAnswers)
      .toEqual(['Answer 1'])
  })
})

describe('App daily challenge lifecycle', () => {
  it('allows retrying when the daily challenge fails to load', async () => {
    const user = userEvent.setup()

    routes.today.mockImplementationOnce(async () =>
      json({
        title: 'Service unavailable'
      }, 503)
    )

    render(<App />)

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent(
      'Unable to load today\'s challenge.'
    )

    expect(
      screen.getByRole('button', {
        name: 'Challenge unavailable'
      })
    ).toBeDisabled()

    await user.click(
      screen.getByRole('button', {
        name: 'Try again'
      })
    )

    expect(
      await screen.findByRole('button', {
        name: 'Start Game'
      })
    ).toBeEnabled()

    expect(
      screen.queryByRole('alert')
    ).not.toBeInTheDocument()

    expect(
      screen.getByText('Daily #42')
    ).toBeInTheDocument()

    expect(routes.today)
      .toHaveBeenCalledTimes(2)
  })

  it('automatically retrieves the next challenge at local midnight', async () => {
    routes.today
      .mockImplementationOnce(async () =>
        json(TODAY)
      )
      .mockImplementation(async () =>
        json(TOMORROW)
      )

    vi.setSystemTime(
      new Date(2026, 11, 9, 23, 59, 59)
    )

    render(<App />)

    await screen.findByRole('button', {
      name: 'Start Game'
    })

    expect(
      screen.getByText('Daily #42')
    ).toBeInTheDocument()

    act(() => {
      vi.setSystemTime(
        new Date(2026, 11, 10, 0, 0, 0)
      )

      // Simulate the browser regaining focus
      // immediately after midnight.
      window.dispatchEvent(new Event('focus'))
    })

    expect(
      await screen.findByText('Daily #43')
    ).toBeInTheDocument()

    expect(
      await screen.findByRole('button', {
        name: 'Start Game'
      })
    ).toBeEnabled()

    expect(routes.today)
      .toHaveBeenCalledTimes(2)

    expect(routes.current)
      .toHaveBeenCalledTimes(2)

    await waitFor(() => {
      expect(readHistory().asOfDate)
        .toBe('2026-12-10')
    })
  })

  it('preserves an older active game and allows moving to today after finishing', async () => {
    const user = userEvent.setup()

    vi.setSystemTime(
      new Date(2026, 11, 10, 0, 0, 5)
    )

    const previousSession = createSessionResponse(3, {
      expiresAt: new Date(
        2026, 11, 10, 12, 0, 0
      ).toISOString()
    })

    const endedSession = createSessionResponse(3, {
      sessionStatus: 'gave-up'
    })

    routes.today.mockImplementation(async () =>
      json(TOMORROW)
    )

    routes.current.mockImplementation(async () =>
      json(previousSession)
    )

    routes.giveUp.mockImplementation(async () =>
      json(endedSession)
    )

    render(<App />)

    await screen.findByRole('heading', {
      name: 'Musical Instruments'
    })

    // The previous day's game stays active.
    expect(
      screen.getByText('Daily #42')
    ).toBeInTheDocument()

    expect(
      screen.getByText('Next challenge available')
    ).toBeInTheDocument()

    expect(answerInput()).toBeEnabled()

    expect(
      screen.queryByRole('button', {
        name: "Play today's challenge"
      })
    ).not.toBeInTheDocument()

    await user.click(
      screen.getByRole('button', {
        name: 'Give up'
      })
    )

    await user.click(
      within(
        screen.getByRole('dialog', {
          name: 'Give up?'
        })
      ).getByRole('button', {
        name: 'Give up'
      })
    )

    const results = await screen.findByRole(
      'dialog',
      { name: 'Nice try!' }
    )

    await user.click(
      within(results).getByRole('button', {
        name: 'View Answers'
      })
    )

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog')
      ).not.toBeInTheDocument()
    })

    // On the next retrieval, the backend returns
    // the finalized previous day's session.
    routes.current.mockImplementation(async () =>
      json(endedSession)
    )

    await user.click(
      screen.getByRole('button', {
        name: "Play today's challenge"
      })
    )

    expect(
      await screen.findByRole('button', {
        name: 'Start Game'
      })
    ).toBeEnabled()

    expect(
      screen.getByText('Daily #43')
    ).toBeInTheDocument()

    expect(
      screen.queryByRole('textbox')
    ).not.toBeInTheDocument()

    expect(routes.today)
      .toHaveBeenCalledTimes(2)

    expect(routes.start)
      .not.toHaveBeenCalled()
  })

  it('disables an expired game and allows moving to the next challenge', async () => {
    const expiresAt = new Date(
      2026, 11, 10, 12, 0, 0
    )

    routes.start.mockImplementation(async () =>
      json(createStartResponse(10, {
        expiresAt: expiresAt.toISOString()
      }))
    )

    routes.submit.mockImplementationOnce(async () =>
      json(createSubmission(1))
    )

    const user = await startNormalGame()

    submitInput('Answer 1')

    await waitFor(() => {
      expect(
        screen.getByRole('progressbar')
      ).toHaveAttribute('aria-valuenow', '1')
    })

    await user.click(
      screen.getByRole('button', {
        name: 'Give up'
      })
    )

    expect(
      screen.getByRole('dialog', {
        name: 'Give up?'
      })
    ).toBeInTheDocument()

    // Simulate returning to the browser after expiration.
    act(() => {
      vi.setSystemTime(
        new Date(expiresAt.getTime() + 1000)
      )

      window.dispatchEvent(new Event('focus'))
    })

    expect(
      await screen.findByRole('alert')
    ).toHaveTextContent(
      'This game session has expired.'
    )

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog')
      ).not.toBeInTheDocument()
    })

    expect(answerInput()).toBeDisabled()

    expect(
      screen.getByRole('button', {
        name: 'Submit'
      })
    ).toBeDisabled()

    expect(
      screen.queryByRole('button', {
        name: 'Give up'
      })
    ).not.toBeInTheDocument()

    expect(
      screen.getByRole('progressbar')
    ).toHaveAttribute('aria-valuenow', '1')

    expect(routes.giveUp)
      .not.toHaveBeenCalled()

    routes.today.mockImplementation(async () =>
      json(TOMORROW)
    )

    await user.click(
      screen.getByRole('button', {
        name: "Play today's challenge"
      })
    )

    expect(
      await screen.findByRole('button', {
        name: 'Start Game'
      })
    ).toBeEnabled()

    expect(
      screen.getByText('Daily #43')
    ).toBeInTheDocument()
  })
})