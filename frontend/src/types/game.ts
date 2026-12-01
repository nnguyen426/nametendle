export type TargetCount = 10 | 20

export interface GameSettings {
  targetCount: TargetCount
  hideTimer: boolean
  darkMode: boolean
}

export type GameResult = {
  status: 'completed' | 'gave-up'
  finishedAt: number
}