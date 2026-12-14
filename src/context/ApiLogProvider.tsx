import { useCallback, useMemo, useState, type ReactNode } from 'react'
import type { ApiLogEntry, ApiLogger } from '../api/apiLog'
import { ApiLogEntriesContext, ApiLoggerContext } from './apiLogContext'

const MAX_ENTRIES = 200

export function ApiLogProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<ApiLogEntry[]>([])

  // Created once so consumers of the logger never re-render because of it.
  const [logger] = useState<ApiLogger>(() => {
    let nextId = 0
    const add = (entry: Omit<ApiLogEntry, 'id'>): number => {
      nextId += 1
      const id = nextId
      setEntries((list) => [{ ...entry, id }, ...list].slice(0, MAX_ENTRIES))
      return id
    }
    return {
      begin(name, summary) {
        const startedAt = performance.now()
        const id = add({
          name,
          summary,
          timestamp: Date.now(),
          durationMs: null,
          outcome: 'pending',
        })
        return (outcome, detail) => {
          const durationMs = performance.now() - startedAt
          setEntries((list) =>
            list.map((entry) =>
              entry.id === id ? { ...entry, outcome, detail, durationMs } : entry,
            ),
          )
        }
      },
      event(name, detail) {
        add({
          name,
          summary: '',
          detail,
          timestamp: Date.now(),
          durationMs: null,
          outcome: 'event',
        })
      },
    }
  })

  const clear = useCallback(() => setEntries([]), [])
  const entriesValue = useMemo(() => ({ entries, clear }), [entries, clear])

  return (
    <ApiLoggerContext value={logger}>
      <ApiLogEntriesContext value={entriesValue}>{children}</ApiLogEntriesContext>
    </ApiLoggerContext>
  )
}
