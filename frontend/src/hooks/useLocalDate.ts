import { useEffect, useState } from 'react'

function getLocalDate(): string {
  const now = new Date()

  const year = now.getFullYear()
  const month = String(
    now.getMonth() + 1
  ).padStart(2, '0')
  const day = String(
    now.getDate()
  ).padStart(2, '0')

  return `${year}-${month}-${day}`
}

export function useLocalDate(): string {
  const [date, setDate] = useState(getLocalDate)

  useEffect(() => {
    function updateDate() {
      setDate(getLocalDate())
    }

    const intervalId = window.setInterval(
      updateDate,
      1000
    )

    window.addEventListener('focus', updateDate)

    document.addEventListener(
      'visibilitychange',
      updateDate
    )

    return () => {
      window.clearInterval(intervalId)

      window.removeEventListener(
        'focus',
        updateDate
      )

      document.removeEventListener(
        'visibilitychange',
        updateDate
      )
    }
  }, [])

  return date
}