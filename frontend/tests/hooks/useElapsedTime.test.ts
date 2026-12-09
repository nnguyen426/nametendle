import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useElapsedTime } from '../../src/hooks/useElapsedTime'

beforeEach(() => {
  vi.useFakeTimers({
    toFake: [
      'performance',
      'requestAnimationFrame',
      'cancelAnimationFrame'
    ]
  })
})

describe('useElapsedTime', () => {
  it('updates elapsed time on animation frames', () => {
    const startedAt = performance.now() - 5000

    const { result } = renderHook(() =>
      useElapsedTime(startedAt, null)
    )

    act(() => {
      vi.advanceTimersToNextFrame()
    })

    const firstElapsedTime = result.current

    expect(firstElapsedTime).toBe(
      performance.now() - startedAt
    )

    expect(firstElapsedTime).toBeGreaterThanOrEqual(5000)

    act(() => {
      vi.advanceTimersToNextFrame()
    })

    expect(result.current).toBe(
      performance.now() - startedAt
    )

    expect(result.current).toBeGreaterThan(
      firstElapsedTime
    )
  })

  it('prevents negative elapsed times', () => {
    const startedAt = performance.now() + 10_000

    const { result } = renderHook(() =>
      useElapsedTime(startedAt, null)
    )

    act(() => {
      vi.advanceTimersToNextFrame()
    })

    expect(result.current).toBe(0)
  })

  it('immediately returns the final time for a recovered finished game', () => {
    const { result } = renderHook(() =>
      useElapsedTime(performance.now(), 30_125)
    )

    expect(result.current).toBe(30_125)

    act(() => {
      vi.advanceTimersByTime(5000)
    })

    expect(result.current).toBe(30_125)
  })

  it('freezes at the server-provided completion time', () => {
    const startedAt = performance.now()

    const { result, rerender } = renderHook<
      number,
      { finishedElapsedTimeMs: number | null }
    >(
      ({
        finishedElapsedTimeMs
      }: {
        finishedElapsedTimeMs: number | null
      }) =>
        useElapsedTime(
          startedAt,
          finishedElapsedTimeMs
        ),
      {
        initialProps: {
          finishedElapsedTimeMs: null
        }
      }
    )

    act(() => {
      vi.advanceTimersByTime(1000)
    })

    expect(result.current).toBeGreaterThan(0)

    rerender({
      finishedElapsedTimeMs: 950
    })

    expect(result.current).toBe(950)

    act(() => {
      vi.advanceTimersByTime(5000)
    })

    expect(result.current).toBe(950)
  })

  it('cancels the animation frame when unmounted', () => {
    const cancelFrame = vi.spyOn(
      window,
      'cancelAnimationFrame'
    )

    const startedAt = performance.now()

    const { unmount } = renderHook(() =>
      useElapsedTime(startedAt, null)
    )

    act(() => {
      vi.advanceTimersToNextFrame()
    })

    unmount()

    expect(cancelFrame).toHaveBeenCalledOnce()
    expect(vi.getTimerCount()).toBe(0)
  })
})