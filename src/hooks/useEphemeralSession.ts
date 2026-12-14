import { useCallback, useEffect, useRef } from 'react'
import { createSession, destroySession } from '../api/promptApi'
import { useApiLogger } from '../context/apiLogContext'

export type SessionTask<T> = (session: LanguageModel, signal: AbortSignal) => Promise<T>

export interface EphemeralSession {
  /** Creates a session, runs `task`, then destroys the session whatever happens. */
  run: <T>(
    options: Omit<LanguageModelCreateOptions, 'signal' | 'monitor'>,
    task: SessionTask<T>,
  ) => Promise<T>
  /** Aborts every running task (create or prompt). */
  abortAll: () => void
}

/**
 * Short-lived sessions for one-shot demos (structured output, multimodal).
 * Everything still running is aborted on unmount.
 */
export function useEphemeralSession(): EphemeralSession {
  const logger = useApiLogger()
  const controllersRef = useRef(new Set<AbortController>())

  useEffect(() => {
    const controllers = controllersRef.current
    return () => {
      for (const controller of controllers) controller.abort()
      controllers.clear()
    }
  }, [])

  const run = useCallback(
    async <T>(
      options: Omit<LanguageModelCreateOptions, 'signal' | 'monitor'>,
      task: SessionTask<T>,
    ): Promise<T> => {
      const controller = new AbortController()
      controllersRef.current.add(controller)
      let session: LanguageModel | null = null
      try {
        session = await createSession({ ...options, signal: controller.signal }, { logger })
        return await task(session, controller.signal)
      } finally {
        controllersRef.current.delete(controller)
        if (session) destroySession(session, logger)
      }
    },
    [logger],
  )

  const abortAll = useCallback(() => {
    for (const controller of controllersRef.current) controller.abort()
  }, [])

  return { run, abortAll }
}
