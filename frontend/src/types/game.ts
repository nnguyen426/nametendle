export type TargetCount = 10 | 20

export type GameResult = {
  status: 'completed' | 'gave-up'
  finishedAt: number
}