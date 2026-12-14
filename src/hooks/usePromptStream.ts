import { useCallback, useEffect, useRef, useState } from 'react'
import { streamPrompt } from '../api/promptApi'
import { isAbortError, mapPromptApiError, type PromptApiErrorInfo } from '../api/errors'
import { useApiLogger } from '../context/apiLogContext'

export type StreamStatus = 'idle' | 'streaming' | 'done' | 'aborted' | 'error'

export interface StreamResult {
  status: Exclude<StreamStatus, 'idle' | 'streaming'>
  text: string
  error: PromptApiErrorInfo | null
}

interface StreamState {
  status: StreamStatus
  text: string
  error: PromptApiErrorInfo | null
}

export interface PromptStream extends StreamState {
  isStreaming: boolean
  /**
   * Streams a prompt, updating `text` as chunks arrive. Resolves when the stream ends.
   * `onText` receives the text so far after every chunk (e.g. to speak finished sentences).
   */
  start: (
    session: LanguageModel,
    input: LanguageModelPrompt,
    options?: Omit<LanguageModelPromptOptions, 'signal'>,
    onText?: (textSoFar: string) => void,
  ) => Promise<StreamResult>
  /** Aborts the current stream through its AbortController. */
  stop: () => void
  reset: () => void
}

const IDLE: StreamState = { status: 'idle', text: '', error: null }

/** Streaming state around `session.promptStreaming()` with Stop support and cleanup on unmount. */
export function usePromptStream(): PromptStream {
  const logger = useApiLogger()
  const [state, setState] = useState<StreamState>(IDLE)
  const controllerRef = useRef<AbortController | null>(null)

  useEffect(() => {
    return () => controllerRef.current?.abort()
  }, [])

  const start = useCallback<PromptStream['start']>(
    async (session, input, options = {}, onText) => {
      controllerRef.current?.abort()
      const controller = new AbortController()
      controllerRef.current = controller
      const isCurrent = () => controllerRef.current === controller

      let text = ''
      setState({ status: 'streaming', text, error: null })
      let result: StreamResult
      try {
        for await (const chunk of streamPrompt(
          session,
          input,
          { ...options, signal: controller.signal },
          logger,
        )) {
          text += chunk
          if (isCurrent()) setState({ status: 'streaming', text, error: null })
          onText?.(text)
        }
        result = { status: 'done', text, error: null }
      } catch (error) {
        result =
          controller.signal.aborted || isAbortError(error)
            ? { status: 'aborted', text, error: null }
            : { status: 'error', text, error: mapPromptApiError(error) }
      }
      if (isCurrent()) {
        controllerRef.current = null
        setState(result)
      }
      return result
    },
    [logger],
  )

  const stop = useCallback(() => controllerRef.current?.abort(), [])
  const reset = useCallback(() => {
    controllerRef.current?.abort()
    controllerRef.current = null
    setState(IDLE)
  }, [])

  return { ...state, isStreaming: state.status === 'streaming', start, stop, reset }
}
