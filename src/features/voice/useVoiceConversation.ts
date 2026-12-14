import { useCallback, useEffect, useRef, useState } from 'react'
import { createSession, destroySession } from '../../api/promptApi'
import { isAbortError, mapPromptApiError, type PromptApiErrorInfo } from '../../api/errors'
import { useApiLogger } from '../../context/apiLogContext'
import type { Recording } from '../../hooks/useAudioRecorder'
import { usePromptStream, type StreamResult } from '../../hooks/usePromptStream'
import { createId } from '../../lib/ids'

export const VOICE_SYSTEM_PROMPT =
  'You are a friendly voice assistant. The user talks to you in audio messages. Reply conversationally in one to three short sentences of plain text, without Markdown or lists, because your reply is read aloud.'

/** Text part sent with every recording, so the model knows what the audio is. */
export const VOICE_TURN_TEXT = "Reply to the user's voice message."

export interface VoiceTurn {
  id: string
  role: 'user' | 'assistant'
  text: string
  /** The recording, for user turns. */
  audio?: { url: string; durationMs: number }
  stopped?: boolean
}

/**
 * A spoken conversation on one session: each recording is a user message
 * with an audio part, so later turns keep the context of earlier ones. The
 * session is destroyed on `end()` and on unmount (remount the owner with a
 * new key when the options change).
 */
export function useVoiceConversation(options: LanguageModelCoreOptions) {
  const logger = useApiLogger()
  const stream = usePromptStream()
  const { start: startStream, stop: stopStream, reset: resetStream } = stream
  const [session, setSession] = useState<LanguageModel | null>(null)
  const [turns, setTurns] = useState<VoiceTurn[]>([])
  const [starting, setStarting] = useState(false)
  const [startError, setStartError] = useState<PromptApiErrorInfo | null>(null)
  const sessionRef = useRef<LanguageModel | null>(null)
  const createRef = useRef<AbortController | null>(null)
  const urlsRef = useRef<string[]>([])

  const releaseAll = useCallback(() => {
    createRef.current?.abort()
    createRef.current = null
    if (sessionRef.current) destroySession(sessionRef.current, logger)
    sessionRef.current = null
    urlsRef.current.forEach((url) => URL.revokeObjectURL(url))
    urlsRef.current = []
  }, [logger])

  useEffect(() => releaseAll, [releaseAll])

  const end = useCallback(() => {
    stopStream()
    releaseAll()
    resetStream()
    setSession(null)
    setTurns([])
  }, [stopStream, releaseAll, resetStream])

  const start = useCallback(async () => {
    end()
    setStartError(null)
    setStarting(true)
    const controller = new AbortController()
    createRef.current = controller
    try {
      const created = await createSession(
        {
          ...options,
          initialPrompts: [{ role: 'system', content: VOICE_SYSTEM_PROMPT }],
          signal: controller.signal,
        },
        { logger },
      )
      if (controller.signal.aborted) {
        destroySession(created, logger)
        return
      }
      sessionRef.current = created
      setSession(created)
    } catch (error) {
      if (!isAbortError(error)) setStartError(mapPromptApiError(error))
    } finally {
      if (createRef.current === controller) {
        createRef.current = null
        setStarting(false)
      }
    }
  }, [end, options, logger])

  /** Sends a recording and streams the reply. `onText` sees the reply so far. */
  const send = useCallback(
    async (
      recording: Recording,
      onText?: (textSoFar: string) => void,
    ): Promise<StreamResult | null> => {
      const current = sessionRef.current
      if (!current) return null
      const url = URL.createObjectURL(recording.blob)
      urlsRef.current.push(url)
      setTurns((existing) => [
        ...existing,
        {
          id: createId('voice'),
          role: 'user',
          text: 'Voice message',
          audio: { url, durationMs: recording.durationMs },
        },
      ])
      const result = await startStream(
        current,
        [
          {
            role: 'user',
            content: [
              { type: 'text', value: VOICE_TURN_TEXT },
              { type: 'audio', value: recording.blob },
            ],
          },
        ],
        {},
        onText,
      )
      if (sessionRef.current !== current) return null
      if (result.text) {
        setTurns((existing) => [
          ...existing,
          {
            id: createId('voice'),
            role: 'assistant',
            text: result.text,
            stopped: result.status === 'aborted',
          },
        ])
      }
      return result
    },
    [startStream],
  )

  return {
    session,
    turns,
    starting,
    replying: stream.isStreaming,
    reply: stream.isStreaming ? stream.text : '',
    error: startError ?? (stream.status === 'error' ? stream.error : null),
    start,
    end,
    send,
    stopReply: stopStream,
  }
}
