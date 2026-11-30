export function calculateEditDistance(
  source: string,
  target: string
): number {
  const rows = source.length + 1
  const columns = target.length + 1

  const distances: number[][] = Array.from(
    { length: rows },
    () => Array<number>(columns).fill(0)
  )

  for (let i = 0; i < rows; i++) {
    distances[i][0] = i
  }

  for (let j = 0; j < columns; j++) {
    distances[0][j] = j
  }

  for (let i = 1; i < rows; i++) {
    for (let j = 1; j < columns; j++) {
      const substitutionCost =
        source[i - 1] === target[j - 1] ? 0 : 1

      distances[i][j] = Math.min(
        distances[i - 1][j] + 1,
        distances[i][j - 1] + 1,
        distances[i - 1][j - 1] + substitutionCost
      )

      // Check for adjacent character transposition.
      if (
        i > 1 &&
        j > 1 &&
        source[i - 1] === target[j - 2] &&
        source[i - 2] === target[j - 1]
      ) {
        distances[i][j] = Math.min(
          distances[i][j],
          distances[i - 2][j - 2] + 1
        )
      }
    }
  }

  return distances[source.length][target.length]
}