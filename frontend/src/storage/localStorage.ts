export type StorageReadResult<T> =
  | { status: 'found'; value: T }
  | { status: 'missing' }
  | { status: 'invalid' }
  | { status: 'unavailable' }

export function readLocalStorage<T>(
  key: string,
  isValid: (value: unknown) => value is T
): StorageReadResult<T> {
  let rawValue: string | null

  try {
    rawValue = window.localStorage.getItem(key)
  } catch {
    return { status: 'unavailable' }
  }

  if (rawValue === null) {
    return { status: 'missing' }
  }

  try {
    const value: unknown = JSON.parse(rawValue)

    if (!isValid(value)) {
      return { status: 'invalid' }
    }

    return {
      status: 'found',
      value
    }
  } catch {
    return { status: 'invalid' }
  }
}

export function writeLocalStorage(
  key: string,
  value: unknown
): boolean {
  try {
    const serializedValue = JSON.stringify(value)

    if (serializedValue === undefined) {
      return false
    }

    window.localStorage.setItem(key, serializedValue)

    return true
  } catch {
    return false
  }
}