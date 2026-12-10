import {
  act,
  renderHook
} from '@testing-library/react'
import {
  beforeEach,
  describe,
  expect,
  it,
  vi
} from 'vitest'
import {
  useSessionExpiration
} from '../../src/hooks/useSessionExpiration'

const EXPIRES_AT = '2026-12-10T12:00:00Z'

beforeEach(() => {
  vi.useFakeTimers()

  vi.setSystemTime(
    new Date('2026-12-10T11:59:59Z')
  )
})

describe('useSessionExpiration', () => {
  it('detects expiration at the expiration boundary', () => {
    const { result } = renderHook(() =>
      useSessionExpiration(EXPIRES_AT, true)
    )

    expect(result.current).toBe(false)

    act(() => {
      vi.advanceTimersByTime(1000)
    })

    expect(result.current).toBe(true)
  })

  it('detects an already expired session on initialization', () => {
    vi.setSystemTime(
      new Date('2026-12-10T12:00:01Z')
    )

    const { result } = renderHook(() =>
      useSessionExpiration(EXPIRES_AT, true)
    )

    expect(result.current).toBe(true)
  })

  it.each([
    'focus',
    'visibilitychange'
  ])(
    'detects expiration on a %s event',
    eventName => {
      const { result } = renderHook(() =>
        useSessionExpiration(EXPIRES_AT, true)
      )

      expect(result.current).toBe(false)

      vi.setSystemTime(
        new Date('2026-12-10T13:00:00Z')
      )

      act(() => {
        const target = eventName === 'focus'
          ? window
          : document

        target.dispatchEvent(
          new Event(eventName)
        )
      })

      expect(result.current).toBe(true)
    }
  )

  it('does not monitor expiration when disabled', () => {
    const { result } = renderHook(() =>
      useSessionExpiration(EXPIRES_AT, false)
    )

    act(() => {
      vi.advanceTimersByTime(2000)
    })

    expect(result.current).toBe(false)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('cleans up its interval and listeners when unmounted', () => {
    const clearInterval = vi.spyOn(
      window,
      'clearInterval'
    )

    const removeWindowListener = vi.spyOn(
      window,
      'removeEventListener'
    )

    const removeDocumentListener = vi.spyOn(
      document,
      'removeEventListener'
    )

    const { unmount } = renderHook(() =>
      useSessionExpiration(EXPIRES_AT, true)
    )

    unmount()

    expect(clearInterval).toHaveBeenCalledOnce()

    expect(removeWindowListener)
      .toHaveBeenCalledWith(
        'focus',
        expect.any(Function)
      )

    expect(removeDocumentListener)
      .toHaveBeenCalledWith(
        'visibilitychange',
        expect.any(Function)
      )
  })
})