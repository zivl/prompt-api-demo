import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  assertUserActivation,
  buildCoreOptions,
  createSession,
  destroySession,
  isPromptApiSupported,
  isSamplingModeSupported,
  type ModelConfig,
} from '../api/promptApi'
import {
  isAbortError,
  mapPromptApiError,
  PromptApiMissingError,
  type PromptApiErrorInfo,
} from '../api/errors'
import { useApiLogger } from '../context/apiLogContext'
import { useAvailability } from './useAvailability'

export interface CreateOverrides {
  initialPrompts?: LanguageModelMessage[]
}

export interface LanguageModelState {
  supported: boolean
  samplingModeSupported: boolean
  /** Options passed to availability() and create(). */
  coreOptions: LanguageModelCoreOptions
  availability: LanguageModelAvailability | null
  checkingAvailability: boolean
  availabilityError: PromptApiErrorInfo | null
  refreshAvailability: () => void
  session: LanguageModel | null
  creating: boolean
  /** `loaded` from the latest downloadprogress event (0 to 1), or null. */
  downloadProgress: number | null
  error: PromptApiErrorInfo | null
  clearError: () => void
  /** Call from a click handler: the first create() downloads the model. */
  create: (overrides?: CreateOverrides) => Promise<LanguageModel | null>
  destroy: () => void
}

interface ActiveSession {
  session: LanguageModel
  optionsKey: string
}

/**
 * Owns one LanguageModel session for the given config: availability, create
 * with download progress, and destroy. The session is destroyed (and any
 * pending create aborted) when the options change and on unmount.
 */
export function useLanguageModel(config: ModelConfig): LanguageModelState {
  const logger = useApiLogger()
  const [supported] = useState(isPromptApiSupported)
  const [samplingModeSupported] = useState(isSamplingModeSupported)
  const coreOptions = useMemo(
    () => buildCoreOptions(config, samplingModeSupported),
    [config, samplingModeSupported],
  )
  const optionsKey = JSON.stringify(coreOptions)
  const availabilityState = useAvailability(coreOptions, supported)
  const { availability, refresh: refreshAvailability } = availabilityState

  const [active, setActive] = useState<ActiveSession | null>(null)
  const [creating, setCreating] = useState(false)
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null)
  const [error, setError] = useState<PromptApiErrorInfo | null>(null)
  const sessionRef = useRef<LanguageModel | null>(null)
  const createControllerRef = useRef<AbortController | null>(null)

  // Tear down on options change and unmount. Under StrictMode the extra
  // mount/unmount happens before any session exists, so it is a no-op.
  useEffect(() => {
    return () => {
      createControllerRef.current?.abort()
      createControllerRef.current = null
      const session = sessionRef.current
      sessionRef.current = null
      if (session) destroySession(session, logger)
    }
  }, [optionsKey, logger])

  const create = useCallback(
    async ({ initialPrompts }: CreateOverrides = {}): Promise<LanguageModel | null> => {
      if (!supported) {
        setError(mapPromptApiError(new PromptApiMissingError()))
        return null
      }
      try {
        assertUserActivation(availability)
      } catch (activationError) {
        setError(mapPromptApiError(activationError))
        return null
      }

      createControllerRef.current?.abort()
      const previous = sessionRef.current
      sessionRef.current = null
      if (previous) destroySession(previous, logger)
      setActive(null)

      const controller = new AbortController()
      createControllerRef.current = controller
      setCreating(true)
      setDownloadProgress(null)
      setError(null)

      try {
        const session = await createSession(
          { ...coreOptions, initialPrompts, signal: controller.signal },
          { logger, onDownloadProgress: setDownloadProgress },
        )
        if (controller.signal.aborted) {
          destroySession(session, logger)
          return null
        }
        sessionRef.current = session
        setActive({ session, optionsKey })
        return session
      } catch (createError) {
        if (!controller.signal.aborted && !isAbortError(createError)) {
          setError(mapPromptApiError(createError))
        }
        return null
      } finally {
        // A newer create() owns the UI state; only the latest attempt resets it.
        if (createControllerRef.current === controller || createControllerRef.current === null) {
          createControllerRef.current = null
          setCreating(false)
          setDownloadProgress(null)
        }
        // A finished download changes availability from 'downloadable' to 'available'.
        refreshAvailability()
      }
    },
    [supported, availability, coreOptions, optionsKey, logger, refreshAvailability],
  )

  const destroy = useCallback(() => {
    createControllerRef.current?.abort()
    createControllerRef.current = null
    const session = sessionRef.current
    sessionRef.current = null
    if (session) destroySession(session, logger)
    setActive(null)
    setCreating(false)
    setDownloadProgress(null)
  }, [logger])

  const clearError = useCallback(() => setError(null), [])

  // A session created for other options is already destroyed by the effect above.
  const session = active?.optionsKey === optionsKey ? active.session : null

  return useMemo(
    () => ({
      supported,
      samplingModeSupported,
      coreOptions,
      availability,
      checkingAvailability: availabilityState.checking,
      availabilityError: availabilityState.error,
      refreshAvailability,
      session,
      creating,
      downloadProgress,
      error,
      clearError,
      create,
      destroy,
    }),
    [
      supported,
      samplingModeSupported,
      coreOptions,
      availability,
      availabilityState.checking,
      availabilityState.error,
      refreshAvailability,
      session,
      creating,
      downloadProgress,
      error,
      clearError,
      create,
      destroy,
    ],
  )
}
