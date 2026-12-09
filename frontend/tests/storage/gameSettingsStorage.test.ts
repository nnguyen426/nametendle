import { describe, expect, it, vi } from 'vitest'
import {
  loadGameSettings,
  saveGameSettings
} from '../../src/storage/gameSettingsStorage'
import type { GameSettings } from '../../src/types/game'

const STORAGE_KEY = 'nametendle:settings:v1'

const DEFAULT_SETTINGS: GameSettings = {
  targetCount: 10,
  hideTimer: false,
  darkMode: false
}

describe('gameSettingsStorage', () => {
  it('returns default settings when nothing is stored', () => {
    expect(loadGameSettings()).toEqual(DEFAULT_SETTINGS)
  })

  it('saves and restores customized settings', () => {
    const settings: GameSettings = {
      targetCount: 20,
      hideTimer: true,
      darkMode: true
    }

    expect(saveGameSettings(settings)).toBe(true)
    expect(loadGameSettings()).toEqual(settings)
  })

  it('replaces previously stored settings', () => {
    saveGameSettings({
      targetCount: 20,
      hideTimer: true,
      darkMode: true
    })

    saveGameSettings(DEFAULT_SETTINGS)

    expect(loadGameSettings()).toEqual(DEFAULT_SETTINGS)
  })

  it.each([
    null,
    [],
    {},
    {
      targetCount: 15,
      hideTimer: false,
      darkMode: false
    },
    {
      targetCount: 10,
      hideTimer: 'true',
      darkMode: false
    },
    {
      targetCount: 10,
      hideTimer: false,
      darkMode: 1
    }
  ])('returns defaults for invalid settings: %j', value => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(value)
    )

    expect(loadGameSettings()).toEqual(DEFAULT_SETTINGS)
  })

  it('returns defaults for corrupted JSON', () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      '{invalid json'
    )

    expect(loadGameSettings()).toEqual(DEFAULT_SETTINGS)
  })

  it('ignores unrecognized stored properties', () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        ...DEFAULT_SETTINGS,
        unknownProperty: true
      })
    )

    expect(loadGameSettings()).toEqual(DEFAULT_SETTINGS)
  })

  it('returns defaults when storage is unavailable', () => {
    vi.spyOn(Storage.prototype, 'getItem')
      .mockImplementation(() => {
        throw new DOMException(
          'Storage access denied',
          'SecurityError'
        )
      })

    expect(loadGameSettings()).toEqual(DEFAULT_SETTINGS)
  })

  it('returns false when saving settings fails', () => {
    vi.spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new DOMException(
          'Storage quota exceeded',
          'QuotaExceededError'
        )
      })

    expect(
      saveGameSettings(DEFAULT_SETTINGS)
    ).toBe(false)
  })
})