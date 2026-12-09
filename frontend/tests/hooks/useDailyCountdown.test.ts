import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useDailyCountdown } from '../../src/hooks/useDailyCountdown'

const SCHEDULED_DATE = '2026-12-09'

beforeEach(() => {
  vi.useFakeTimers()

  vi.setSystemTime(
    new Date(2026, 11, 9, 23, 59, 58)
  )
})

describe('useDailyCountdown', () => {
  it('calculates the initial time remaining until local midnight', () => {
    const { result } = renderHook(() =>
      useDailyCountdown(SCHEDULED_DATE)
    )

    expect(result.current).toEqual({
      remainingMs: 2000,
      hasRolledOver: false
    })
  })

  it('counts down and detects midnight rollover', () => {
    const { result } = renderHook(() =>
      useDailyCountdown(SCHEDULED_DATE)
    )

    act(() => {
      vi.advanceTimersByTime(1000)
    })

    expect(result.current).toEqual({
      remainingMs: 1000,
      hasRolledOver: false
    })

    act(() => {
      vi.advanceTimersByTime(1000)
    })

    expect(result.current).toEqual({
      remainingMs: 0,
      hasRolledOver: true
    })

    act(() => {
      vi.advanceTimersByTime(5000)
    })

    expect(result.current.remainingMs).toBe(0)
    expect(result.current.hasRolledOver).toBe(true)
  })

  it('immediately detects an already expired challenge date', () => {
    vi.setSystemTime(
      new Date(2026, 11, 10, 12, 0, 0)
    )

    const { result } = renderHook(() =>
      useDailyCountdown(SCHEDULED_DATE)
    )

    expect(result.current).toEqual({
      remainingMs: 0,
      hasRolledOver: true
    })
  })

  it.each([
    'focus',
    'visibilitychange'
  ])(
    'refreshes the countdown on a %s event',
    eventName => {
      const { result } = renderHook(() =>
        useDailyCountdown(SCHEDULED_DATE)
      )

      // Changing system time alone does not run
      // the scheduled interval callback.
      vi.setSystemTime(
        new Date(2026, 11, 10, 0, 0, 5)
      )

      expect(result.current.remainingMs).toBe(2000)

      act(() => {
        const target = eventName === 'focus'
          ? window
          : document

        target.dispatchEvent(new Event(eventName))
      })

      expect(result.current).toEqual({
        remainingMs: 0,
        hasRolledOver: true
      })
    }
  )

  it('updates when the scheduled challenge date changes', () => {
    const { result, rerender } = renderHook(
      ({ scheduledDate }) =>
        useDailyCountdown(scheduledDate),
      {
        initialProps: {
          scheduledDate: SCHEDULED_DATE
        }
      }
    )

    rerender({
      scheduledDate: '2026-12-10'
    })

    const nextMidnight = new Date(
      2026, 11, 11, 0, 0, 0
    ).getTime()

    expect(result.current).toEqual({
      remainingMs: nextMidnight - Date.now(),
      hasRolledOver: false
    })
  })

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
      useDailyCountdown(SCHEDULED_DATE)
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