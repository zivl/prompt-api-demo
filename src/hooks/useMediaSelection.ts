import { useCallback, useEffect, useRef, useState } from 'react'

export interface MediaSelection {
  blob: Blob
  /** Object URL for previews; revoked when replaced or on unmount. */
  url: string
  name: string
}

/** Holds a selected file or recording with a preview URL that never leaks. */
export function useMediaSelection() {
  const [selection, setSelection] = useState<MediaSelection | null>(null)
  const urlRef = useRef<string | null>(null)

  useEffect(() => {
    return () => {
      if (urlRef.current) URL.revokeObjectURL(urlRef.current)
      urlRef.current = null
    }
  }, [])

  const select = useCallback((blob: Blob | null, name = 'recording') => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    const url = blob ? URL.createObjectURL(blob) : null
    urlRef.current = url
    setSelection(blob && url ? { blob, url, name } : null)
  }, [])

  return [selection, select] as const
}
