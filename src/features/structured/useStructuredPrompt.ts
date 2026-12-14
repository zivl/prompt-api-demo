import { useCallback, useState } from 'react'
import { promptOnce } from '../../api/promptApi'
import { isAbortError, mapPromptApiError, type PromptApiErrorInfo } from '../../api/errors'
import { useApiLogger } from '../../context/apiLogContext'
import { useEphemeralSession } from '../../hooks/useEphemeralSession'
import { parseModelJson, type JsonObject, type JsonParseResult } from '../../lib/jsonSchema'

export type StructuredState =
  | { status: 'idle' }
  | { status: 'running' }
  | { status: 'done'; raw: string; parsed: JsonParseResult }
  | { status: 'aborted' }
  | { status: 'error'; error: PromptApiErrorInfo }

export interface StructuredRequest {
  options: LanguageModelCoreOptions
  prompt: string
  schema: JsonObject
  omitResponseConstraintInput: boolean
}

/** One-shot prompt with responseConstraint on a short-lived session. */
export function useStructuredPrompt() {
  const logger = useApiLogger()
  const { run, abortAll } = useEphemeralSession()
  const [state, setState] = useState<StructuredState>({ status: 'idle' })

  const execute = useCallback(
    async ({ options, prompt, schema, omitResponseConstraintInput }: StructuredRequest) => {
      setState({ status: 'running' })
      try {
        const raw = await run(options, (session, signal) =>
          promptOnce(
            session,
            prompt,
            { responseConstraint: schema, omitResponseConstraintInput, signal },
            logger,
          ),
        )
        setState({ status: 'done', raw, parsed: parseModelJson(raw) })
      } catch (error) {
        setState(
          isAbortError(error)
            ? { status: 'aborted' }
            : { status: 'error', error: mapPromptApiError(error) },
        )
      }
    },
    [run, logger],
  )

  const reset = useCallback(() => {
    abortAll()
    setState({ status: 'idle' })
  }, [abortAll])

  return { state, execute, stop: abortAll, reset }
}
