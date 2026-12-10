import { useEffect, useState } from 'react'

const EXPIRATION_CHECK_INTERVAL_MS = 1000

export function hasSessionExpired(
  expiresAt: string
): boolean {
  const expirationTime = Date.parse(expiresAt)

  return (
    Number.isFinite(expirationTime) &&
    Date.now() >= expirationTime
  )
}

export function useSessionExpiration(
  expiresAt: string,
  enabled: boolean
): boolean {
  const [hasExpired, setHasExpired] = useState(
    () => enabled && hasSessionExpired(expiresAt)
  )

  useEffect(() => {
    if (!enabled || hasExpired) {
      return
    }

    function checkExpiration() {
      if (hasSessionExpired(expiresAt)) {
        setHasExpired(true)
      }
    }

    const intervalId = window.setInterval(
      checkExpiration,
      EXPIRATION_CHECK_INTERVAL_MS
    )

    window.addEventListener(
      'focus',
      checkExpiration
    )

    document.addEventListener(
      'visibilitychange',
      checkExpiration
    )

    return () => {
      window.clearInterval(intervalId)

      window.removeEventListener(
        'focus',
        checkExpiration
      )

      document.removeEventListener(
        'visibilitychange',
        checkExpiration
      )
    }
  }, [expiresAt, enabled, hasExpired])

  return enabled && hasExpired
}