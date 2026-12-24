import { useSyncExternalStore } from 'react'
import {
  getGameStreaks,
  subscribeToGameHistory
} from '../storage/gameHistoryStorage'

export function useGameStreaks() {
  return useSyncExternalStore(
    subscribeToGameHistory,
    getGameStreaks
  )
}