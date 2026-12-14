import { useCallback, useEffect, useRef, useState } from 'react'
import { getErrorName } from '../api/errors'

export type CameraStatus = 'off' | 'starting' | 'on'

function isCameraSupported(): boolean {
  return (
    typeof navigator !== 'undefined' && typeof navigator.mediaDevices?.getUserMedia === 'function'
  )
}

/** Camera stream via getUserMedia. The tracks are stopped on `stop()` and on unmount. */
export function useCamera() {
  const [supported] = useState(isCameraSupported)
  const [stream, setStream] = useState<MediaStream | null>(null)
  const [status, setStatus] = useState<CameraStatus>('off')
  const [error, setError] = useState<string | null>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const release = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
  }, [])

  useEffect(() => release, [release])

  const start = useCallback(async () => {
    if (!supported || streamRef.current) return
    setError(null)
    setStatus('starting')
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user' },
        audio: false,
      })
      streamRef.current = media
      setStream(media)
      setStatus('on')
    } catch (startError) {
      setStatus('off')
      setError(
        getErrorName(startError) === 'NotAllowedError'
          ? 'Camera access was denied. Allow it in the site settings.'
          : 'Could not start the camera. Check that one is connected.',
      )
    }
  }, [supported])

  const stop = useCallback(() => {
    release()
    setStream(null)
    setStatus('off')
  }, [release])

  return { supported, stream, status, error, start, stop }
}
