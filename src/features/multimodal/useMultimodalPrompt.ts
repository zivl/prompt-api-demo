import { useCallback, useMemo, useState } from 'react'
import { buildCoreOptions } from '../../api/promptApi'
import { isAbortError, mapPromptApiError, type PromptApiErrorInfo } from '../../api/errors'
import { usePromptApi } from '../../context/promptApiContext'
import { useAvailability } from '../../hooks/useAvailability'
import { useEphemeralSession } from '../../hooks/useEphemeralSession'
import { usePromptStream } from '../../hooks/usePromptStream'

export type MediaKind = 'image' | 'audio'

export function buildMediaPrompt(
  kind: MediaKind,
  text: string,
  media: Blob,
): LanguageModelMessage[] {
  const part: LanguageModelMessageContent =
    kind === 'image' ? { type: 'image', value: media } : { type: 'audio', value: media }
  return [{ role: 'user', content: [{ type: 'text', value: text }, part] }]
}

/**
 * Streams a text + image/audio prompt on a short-lived session whose
 * expectedInputs include the media type, after checking availability() with
 * the same options.
 */
export function useMultimodalPrompt(kind: MediaKind) {
  const { supported, config, samplingModeSupported } = usePromptApi()
  const options = useMemo(
    () => buildCoreOptions({ ...config, inputs: ['text', kind] }, samplingModeSupported),
    [config, kind, samplingModeSupported],
  )
  const availability = useAvailability(options, supported)
  const stream = usePromptStream()
  const { start, stop: stopStream, reset: resetStream } = stream
  const { run, abortAll } = useEphemeralSession()
  const [running, setRunning] = useState(false)
  const [createError, setCreateError] = useState<PromptApiErrorInfo | null>(null)

  const execute = useCallback(
    async (text: string, media: Blob) => {
      setCreateError(null)
      resetStream()
      setRunning(true)
      try {
        await run(options, (session) => start(session, buildMediaPrompt(kind, text, media)))
      } catch (error) {
        if (!isAbortError(error)) setCreateError(mapPromptApiError(error))
      } finally {
        setRunning(false)
      }
    },
    [run, start, resetStream, options, kind],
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
