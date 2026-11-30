export async function copyToClipboard(text: string): Promise<void> {
  if (!navigator.clipboard) {
    throw new Error('Clipboard API is unavailable.')
  }

  await navigator.clipboard.writeText(text)
}