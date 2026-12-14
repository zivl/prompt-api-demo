import { useCallback, useEffect, useRef, useState } from 'react'
import { getErrorName } from '../api/errors'

export type RecorderStatus = 'idle' | 'requesting' | 'recording'

export interface Recording {
  blob: Blob
  durationMs: number
}

export interface StartRecordingOptions {
  /** Stops automatically after this long, to keep audio prompts small. */
  maxDurationMs?: number
}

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
  const [elapsedMs, setElapsedMs] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const releaseResources = useCallback(() => {
    if (timerRef.current !== null) clearInterval(timerRef.current)
    timerRef.current = null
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
      releaseResources()
    }
  }, [releaseResources])

  const stop = useCallback(() => {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop()
  }, [])

  const start = useCallback(
    async (
      onRecorded: (recording: Recording) => void,
      { maxDurationMs }: StartRecordingOptions = {},
    ) => {
      if (!supported || recorderRef.current) return
      setError(null)
      setElapsedMs(0)
      setStatus('requesting')
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
        streamRef.current = stream
        const recorder = new MediaRecorder(stream)
        const chunks: Blob[] = []
        const startedAt = Date.now()
        recorder.ondataavailable = (event) => {
          if (event.data.size > 0) chunks.push(event.data)
        }
        recorder.onstop = () => {
          recorderRef.current = null
          releaseResources()
          setStatus('idle')
          if (chunks.length > 0) {
            onRecorded({
              blob: new Blob(chunks, { type: recorder.mimeType || 'audio/webm' }),
              durationMs: Date.now() - startedAt,
            })
          }
        }
        recorderRef.current = recorder
        recorder.start()
        setStatus('recording')
        timerRef.current = setInterval(() => {
          const elapsed = Date.now() - startedAt
          setElapsedMs(elapsed)
          if (maxDurationMs !== undefined && elapsed >= maxDurationMs) stop()
        }, 250)
      } catch (startError) {
        releaseResources()
        setStatus('idle')
        setError(
          getErrorName(startError) === 'NotAllowedError'
            ? 'Microphone access was denied. Allow it in the site settings to record.'
            : 'Could not start recording. Check that a microphone is connected.',
        )
      }
    },
    [supported, releaseResources, stop],
  )

  return { supported, status, elapsedMs, error, start, stop }
}
