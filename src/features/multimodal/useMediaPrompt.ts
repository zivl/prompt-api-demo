import { useCallback, useMemo, useState } from 'react'
import { buildCoreOptions } from '../../api/promptApi'
import { isAbortError, mapPromptApiError, type PromptApiErrorInfo } from '../../api/errors'
import { usePromptApi } from '../../context/promptApiContext'
import { useAvailability } from '../../hooks/useAvailability'
import { useEphemeralSession } from '../../hooks/useEphemeralSession'
import { usePromptStream } from '../../hooks/usePromptStream'

export type MediaKind = 'image' | 'audio'

export const IMAGE_INPUT: readonly MediaKind[] = ['image']
export const AUDIO_INPUT: readonly MediaKind[] = ['audio']

/**
 * Streams one user message with text and media parts on a short-lived session.
 * expectedInputs include the media kinds, and availability() is checked with
 * the same options. Pass a stable `kinds` array (e.g. IMAGE_INPUT).
 */
export function useMediaPrompt(kinds: readonly MediaKind[]) {
  const { supported, config, samplingModeSupported } = usePromptApi()
  const options = useMemo(
    () => buildCoreOptions({ ...config, inputs: ['text', ...kinds] }, samplingModeSupported),
    [config, kinds, samplingModeSupported],
  )
  const availability = useAvailability(options, supported)
  const stream = usePromptStream()
  const { start, stop: stopStream, reset: resetStream } = stream
  const { run, abortAll } = useEphemeralSession()
  const [running, setRunning] = useState(false)
  const [createError, setCreateError] = useState<PromptApiErrorInfo | null>(null)

  const execute = useCallback(
    async (content: LanguageModelMessageContent[]) => {
      setCreateError(null)
      resetStream()
      setRunning(true)
      try {
        await run(options, (session) => start(session, [{ role: 'user', content }]))
      } catch (error) {
        if (!isAbortError(error)) setCreateError(mapPromptApiError(error))
      } finally {
        setRunning(false)
      }
    },
    [run, start, resetStream, options],
  )

  const stop = useCallback(() => {
    stopStream()
    abortAll()
  }, [stopStream, abortAll])

  return {
    options,
    availability,
    output: stream.text,
    stopped: stream.status === 'aborted',
    error: createError ?? (stream.status === 'error' ? stream.error : null),
    running,
    execute,
    stop,
  }
}
