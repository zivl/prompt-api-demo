import { createContext, use } from 'react'
import { noopLogger, type ApiLogEntry, type ApiLogger } from '../api/apiLog'

export interface ApiLogEntriesValue {
  /** Newest first. */
  entries: ApiLogEntry[]
  clear: () => void
}

/** Split from the entries so components that only log do not re-render on every entry. */
export const ApiLoggerContext = createContext<ApiLogger>(noopLogger)

export const ApiLogEntriesContext = createContext<ApiLogEntriesValue>({
  entries: [],
  clear: () => undefined,
})

/** The app logger, or a no-op outside ApiLogProvider (handy for hook tests). */
export function useApiLogger(): ApiLogger {
  return use(ApiLoggerContext)
}

export function useApiLogEntries(): ApiLogEntriesValue {
  return use(ApiLogEntriesContext)
}
