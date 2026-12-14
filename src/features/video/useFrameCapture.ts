import { useCallback, useEffect, useRef, useState } from 'react'
import { isAbortError } from '../../api/errors'
import { useBlobUrls } from '../../hooks/useBlobUrls'
import { captureVideoFrames, type CapturedFrame } from '../../lib/videoFrames'

/** Samples still frames from a video file, with preview URLs. Cancels on unmount. */
export function useFrameCapture() {
  const [frames, replaceFrames] = useBlobUrls<CapturedFrame>()
  const [capturing, setCapturing] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const controllerRef = useRef<AbortController | null>(null)

  useEffect(() => () => controllerRef.current?.abort(), [])

  const capture = useCallback(
    async (video: Blob, count: number) => {
      controllerRef.current?.abort()
      const controller = new AbortController()
      controllerRef.current = controller
      replaceFrames([])
      setError(null)
      setCapturing(true)
      try {
        const captured = await captureVideoFrames(video, count, { signal: controller.signal })
        if (!controller.signal.aborted) replaceFrames(captured)
      } catch (captureError) {
        if (!isAbortError(captureError) && !controller.signal.aborted) {
          setError(
            captureError instanceof Error ? captureError.message : 'Could not read the video.',
          )
        }
      } finally {
        if (controllerRef.current === controller) {
          controllerRef.current = null
          setCapturing(false)
        }
      }
    },
    [replaceFrames],
  )

  return { frames, capturing, error, capture }
}
