import { isAbortError, mapPromptApiError } from './errors'

export type ApiCallOutcome = 'success' | 'error' | 'aborted'

export type ApiLogOutcome = ApiCallOutcome | 'pending' | 'event'

export interface ApiLogEntry {
  id: number
  /** API member, e.g. `LanguageModel.create` or `session.promptStreaming`. */
  name: string
  /** Short summary of the options passed. */
  summary: string
  /** Wall-clock time the call started (ms since epoch). */
  timestamp: number
  durationMs: number | null
  outcome: ApiLogOutcome
  detail?: string
}

export type ApiCallEnd = (outcome: ApiCallOutcome, detail?: string) => void

/** Sink for API calls and events. The UI implementation lives in ApiLogProvider. */
export interface ApiLogger {
  begin(name: string, summary: string): ApiCallEnd
  event(name: string, detail: string): void
}

export const noopLogger: ApiLogger = {
  begin: () => () => undefined,
  event: () => undefined,
}

/** Runs `call`, recording its duration and outcome on `logger`. Re-throws errors. */
export async function trackCall<T>(
  logger: ApiLogger,
  name: string,
  summary: string,
  call: () => Promise<T>,
  describe?: (value: T) => string,
): Promise<T> {
  const end = logger.begin(name, summary)
  try {
    const value = await call()
    end('success', describe?.(value))
    return value
  } catch (error) {
    end(isAbortError(error) ? 'aborted' : 'error', mapPromptApiError(error).title)
    throw error
  }
}
