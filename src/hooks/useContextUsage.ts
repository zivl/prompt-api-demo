import { useCallback, useEffect, useEffectEvent, useMemo, useSyncExternalStore } from 'react'
import { onSessionActivity, readContextUsage } from '../api/promptApi'
import { contextUsagePercent, formatContextUsage } from '../lib/contextUsage'

export interface ContextUsageState {
  usage: number | null
  window: number | null
  /** 0..100, or null when the browser does not report usage. */
  percent: number | null
  label: string
}

/**
 * Reads `contextUsage / contextWindow` from a session. Both are plain
 * properties that change after prompts, so this subscribes to the wrapper's
 * activity notifications and to `contextoverflow`, and re-reads on each.
 */
export function useContextUsage(
  session: LanguageModel | null,
  onOverflow?: () => void,
): ContextUsageState {
  const subscribe = useCallback(
    (notify: () => void) => {
      const unsubscribe = onSessionActivity(notify)
      session?.addEventListener('contextoverflow', notify)
      return () => {
        unsubscribe()
        session?.removeEventListener('contextoverflow', notify)
      }
    },
    [session],
  )
  const usage = useSyncExternalStore(subscribe, () => readContextUsage(session).usage)
  const window = useSyncExternalStore(subscribe, () => readContextUsage(session).window)

  const handleOverflow = useEffectEvent(() => onOverflow?.())
  useEffect(() => {
    if (!session) return
    const listener = () => handleOverflow()
    session.addEventListener('contextoverflow', listener)
    return () => session.removeEventListener('contextoverflow', listener)
  }, [session])

  return useMemo(
    () => ({
      usage,
      window,
      percent: contextUsagePercent(usage, window),
      label: formatContextUsage(usage, window),
    }),
    [usage, window],
  )
}
