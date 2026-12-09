import { describe, expect, it, vi } from 'vitest'
import {
  readLocalStorage,
  writeLocalStorage
} from '../../src/storage/localStorage'

const STORAGE_KEY = 'nametendle:test'

function isString(value: unknown): value is string {
  return typeof value === 'string'
}

describe('readLocalStorage', () => {
  it('returns missing when the key does not exist', () => {
    expect(
      readLocalStorage(STORAGE_KEY, isString)
    ).toEqual({
      status: 'missing'
    })
  })

  it('returns a valid stored value', () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify('Piano')
    )

    expect(
      readLocalStorage(STORAGE_KEY, isString)
    ).toEqual({
      status: 'found',
      value: 'Piano'
    })
  })

  it('returns invalid when JSON cannot be parsed', () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      '{invalid json'
    )

    expect(
      readLocalStorage(STORAGE_KEY, isString)
    ).toEqual({
      status: 'invalid'
    })
  })

  it('returns invalid when the value fails validation', () => {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(123)
    )

    expect(
      readLocalStorage(STORAGE_KEY, isString)
    ).toEqual({
      status: 'invalid'
    })
  })

  it('returns unavailable when storage access fails', () => {
    vi.spyOn(Storage.prototype, 'getItem')
      .mockImplementation(() => {
        throw new DOMException(
          'Storage access denied',
          'SecurityError'
        )
      })

    expect(
      readLocalStorage(STORAGE_KEY, isString)
    ).toEqual({
      status: 'unavailable'
    })
  })
})

describe('writeLocalStorage', () => {
  it('serializes and stores a valid value', () => {
    const value = {
      currentStreak: 3,
      highestStreak: 5
    }

    expect(
      writeLocalStorage(STORAGE_KEY, value)
    ).toBe(true)

    expect(
      window.localStorage.getItem(STORAGE_KEY)
    ).toBe(JSON.stringify(value))
  })

  it('rejects values that cannot be serialized', () => {
    expect(
      writeLocalStorage(STORAGE_KEY, undefined)
    ).toBe(false)

    expect(
      window.localStorage.getItem(STORAGE_KEY)
    ).toBeNull()
  })

  it('handles exceeded storage quotas', () => {
    vi.spyOn(Storage.prototype, 'setItem')
      .mockImplementation(() => {
        throw new DOMException(
          'Storage quota exceeded',
          'QuotaExceededError'
        )
      })

    expect(
      writeLocalStorage(STORAGE_KEY, 'Piano')
    ).toBe(false)
  })
})