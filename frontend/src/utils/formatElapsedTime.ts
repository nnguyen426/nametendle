export function formatElapsedTime(milliseconds: number): string {
  const totalHundredths = Math.floor(milliseconds / 10)

  const minutes = Math.floor(totalHundredths / 6000)
  const seconds = Math.floor(totalHundredths / 100) % 60
  const hundredths = totalHundredths % 100

  const formattedMinutes = String(minutes).padStart(2, '0')
  const formattedSeconds = String(seconds).padStart(2, '0')
  const formattedHundredths = String(hundredths).padStart(2, '0')

  return `${formattedMinutes}:${formattedSeconds}.${formattedHundredths}`
}