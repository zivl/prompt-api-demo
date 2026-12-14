/** Copies text to the clipboard. Resolves false when the browser refuses or lacks the API. */
export async function copyText(text: string): Promise<boolean> {
  if (typeof navigator === 'undefined' || !('clipboard' in navigator)) return false
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}
