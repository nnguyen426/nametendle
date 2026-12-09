import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useLocalDate } from '../../src/hooks/useLocalDate'

beforeEach(() => {
  vi.useFakeTimers()

  vi.setSystemTime(
    new Date(2026, 11, 31, 23, 59, 59)
  )
})

describe('useLocalDate', () => {
  it('returns a correctly formatted local date', () => {
    vi.setSystemTime(
      new Date(2026, 0, 5, 12, 0, 0)
    )

    const { result } = renderHook(() =>
      useLocalDate()
    )

    expect(result.current).toBe('2026-01-05')
  })

  it('updates the local date at midnight across a year boundary', () => {
    const { result } = renderHook(() =>
      useLocalDate()
    )

    expect(result.current).toBe('2026-12-31')

    act(() => {
      vi.advanceTimersByTime(1000)
    })

    expect(result.current).toBe('2027-01-01')
  })

  it.each([
    'focus',
    'visibilitychange'
  ])(
    'refreshes the local date on a %s event',
    eventName => {
      const { result } = renderHook(() =>
        useLocalDate()
      )

      vi.setSystemTime(
        new Date(2027, 0, 1, 8, 0, 0)
      )

      expect(result.current).toBe('2026-12-31')

      act(() => {
        const target = eventName === 'focus'
          ? window
          : document

        target.dispatchEvent(new Event(eventName))
      })

      expect(result.current).toBe('2027-01-01')
    }
  )

  it('cleans up its interval and event listeners when unmounted', () => {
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
      useLocalDate()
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