import { useCallback, useEffect, useRef, useState } from 'react'
import { getErrorName } from '../../api/errors'

export type RecorderStatus = 'idle' | 'requesting' | 'recording'

function isRecordingSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.MediaRecorder === 'function' &&
    typeof navigator.mediaDevices?.getUserMedia === 'function'
  )
}

/** Microphone recording through MediaRecorder. Tracks are stopped when done or unmounted. */
export function useAudioRecorder() {
  const [supported] = useState(isRecordingSupported)
  const [status, setStatus] = useState<RecorderStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const releaseStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
  }, [])

  useEffect(() => {
    return () => {
      const recorder = recorderRef.current
      recorderRef.current = null
      if (recorder) {
        // Do not deliver a recording to an unmounted component.
        recorder.onstop = null
        if (recorder.state !== 'inactive') recorder.stop()
      }
      releaseStream()
    }
  }, [releaseStream])

  const start = useCallback(
    async (onRecorded: (blob: Blob) => void) => {
      if (!supported || recorderRef.current) return
      setError(null)
      setStatus('requesting')
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
        streamRef.current = stream
        const recorder = new MediaRecorder(stream)
        const chunks: Blob[] = []
        recorder.ondataavailable = (event) => {
          if (event.data.size > 0) chunks.push(event.data)
        }
        recorder.onstop = () => {
          recorderRef.current = null
          releaseStream()
          setStatus('idle')
          if (chunks.length > 0) {
            onRecorded(new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }))
          }
        }
        recorderRef.current = recorder
        recorder.start()
        setStatus('recording')
      } catch (startError) {
        releaseStream()
        setStatus('idle')
        setError(
          getErrorName(startError) === 'NotAllowedError'
            ? 'Microphone access was denied. Allow it in the site settings to record.'
            : 'Could not start recording. Check that a microphone is connected.',
        )
      }
    },
    [supported, releaseStream],
  )

  const stop = useCallback(() => {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
  }, [])

  return { supported, status, error, start, stop }
}
