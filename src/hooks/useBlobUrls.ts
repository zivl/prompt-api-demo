import { useCallback, useEffect, useRef, useState } from 'react'

export type WithUrl<T> = T & { url: string }

/**
 * A list of blob-backed items with object URLs for previews. URLs are revoked
 * when the list is replaced and on unmount.
 */
export function useBlobUrls<T extends { blob: Blob }>() {
  const [items, setItems] = useState<WithUrl<T>[]>([])
  const urlsRef = useRef<string[]>([])

  const revokeAll = useCallback(() => {
    urlsRef.current.forEach((url) => URL.revokeObjectURL(url))
    urlsRef.current = []
  }, [])

  useEffect(() => revokeAll, [revokeAll])

  const replace = useCallback(
    (next: T[]) => {
      revokeAll()
      const withUrls = next.map((item) => ({ ...item, url: URL.createObjectURL(item.blob) }))
      urlsRef.current = withUrls.map((item) => item.url)
      setItems(withUrls)
    },
    [revokeAll],
  )

  return [items, replace] as const
}
