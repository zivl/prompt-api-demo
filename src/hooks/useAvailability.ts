import { useCallback, useEffect, useState } from 'react'
import { checkAvailability } from '../api/promptApi'
import { mapPromptApiError, type PromptApiErrorInfo } from '../api/errors'
import { useApiLogger } from '../context/apiLogContext'

export interface AvailabilityState {
  /** Latest result for the current options, or null while the first check runs. */
  availability: LanguageModelAvailability | null
  checking: boolean
  error: PromptApiErrorInfo | null
  refresh: () => void
}

interface AvailabilityResult {
  key: string
  availability: LanguageModelAvailability | null
  error: PromptApiErrorInfo | null
}

/**
 * Runs `LanguageModel.availability(options)` whenever the options change (by
 * value, not identity) or `refresh()` is called. Stale responses are dropped,
 * which also covers StrictMode's double effect run.
 */
export function useAvailability(
  options: LanguageModelCoreOptions,
  enabled = true,
): AvailabilityState {
  const logger = useApiLogger()
  const optionsKey = JSON.stringify(options)
  const [refreshCount, setRefreshCount] = useState(0)
  const requestKey = `${optionsKey}#${refreshCount}`
  const [result, setResult] = useState<AvailabilityResult | null>(null)

  useEffect(() => {
    if (!enabled) return
    let cancelled = false
    // Options are plain JSON (types, languages, samplingMode), so the round
    // trip is lossless and keys the effect on content rather than identity.
    const requestOptions = JSON.parse(optionsKey) as LanguageModelCoreOptions
    checkAvailability(requestOptions, logger).then(
      (availability) => {
        if (!cancelled) setResult({ key: requestKey, availability, error: null })
      },
      (error: unknown) => {
        if (!cancelled) {
          setResult({ key: requestKey, availability: null, error: mapPromptApiError(error) })
        }
      },
    )
    return () => {
      cancelled = true
    }
  }, [enabled, optionsKey, requestKey, logger])

  const refresh = useCallback(() => setRefreshCount((count) => count + 1), [])

  // Keep showing the last value during a manual refresh, but not after the options change.
  const sameOptions = result?.key.startsWith(`${optionsKey}#`) ?? false
  return {
    availability: sameOptions ? (result?.availability ?? null) : null,
    checking: enabled && result?.key !== requestKey,
    error: sameOptions ? (result?.error ?? null) : null,
    refresh,
  }
}
