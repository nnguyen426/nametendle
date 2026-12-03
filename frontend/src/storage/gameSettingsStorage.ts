import type { GameSettings } from '../types/game'
import {
  readLocalStorage,
  writeLocalStorage
} from './localStorage'

const STORAGE_KEY = 'nametendle:settings:v1'

const DEFAULT_SETTINGS: GameSettings = {
  targetCount: 10,
  hideTimer: false,
  darkMode: false
}

function isGameSettings(
  value: unknown
): value is GameSettings {
  if (
    typeof value !== 'object' ||
    value === null ||
    Array.isArray(value)
  ) {
    return false
  }

  return (
    'targetCount' in value &&
    (value.targetCount === 10 || value.targetCount === 20) &&
    'hideTimer' in value &&
    typeof value.hideTimer === 'boolean' &&
    'darkMode' in value &&
    typeof value.darkMode === 'boolean'
  )
}

export function loadGameSettings(): GameSettings {
  const result = readLocalStorage(
    STORAGE_KEY,
    isGameSettings
  )

  if (result.status === 'found') {
    return {
      targetCount: result.value.targetCount,
      hideTimer: result.value.hideTimer,
      darkMode: result.value.darkMode
    }
  }

  return { ...DEFAULT_SETTINGS }
}

export function saveGameSettings(
  settings: GameSettings
): boolean {
  return writeLocalStorage(STORAGE_KEY, settings)
}