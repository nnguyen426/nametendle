import { describe, expect, it, vi } from 'vitest'
import { copyToClipboard } from '../../src/utils/copyToClipboard'

describe('copyToClipboard', () => {
  it('writes the supplied text to the clipboard', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)

    vi.stubGlobal('navigator', {
      clipboard: {
        writeText
      }
    })

    const text = 'NameTendle #42'

    await expect(
      copyToClipboard(text)
    ).resolves.toBeUndefined()

    expect(writeText).toHaveBeenCalledOnce()
    expect(writeText).toHaveBeenCalledWith(text)
  })

  it('throws when the Clipboard API is unavailable', async () => {
    vi.stubGlobal('navigator', {
      clipboard: undefined
    })

    await expect(
      copyToClipboard('Test')
    ).rejects.toThrow('Clipboard API is unavailable.')
  })

  it('propagates clipboard permission errors', async () => {
    const error = new DOMException(
      'Clipboard access denied',
      'NotAllowedError'
    )

    const writeText = vi.fn().mockRejectedValue(error)

    vi.stubGlobal('navigator', {
      clipboard: {
        writeText
      }
    })

    await expect(
      copyToClipboard('Test')
    ).rejects.toBe(error)
  })
})