import { useCallback, useMemo, useState, type ReactNode } from 'react'
import { DEFAULT_MODEL_CONFIG, type ModelConfig } from '../api/promptApi'
import { useContextUsage } from '../hooks/useContextUsage'
import { useLanguageModel } from '../hooks/useLanguageModel'
import { useApiLogger } from './apiLogContext'
import {
  DEFAULT_SYSTEM_PROMPT,
  PromptApiContext,
  type PromptApiContextValue,
  type StartSessionOptions,
} from './promptApiContext'

export interface PromptApiProviderProps {
  children: ReactNode
  initialConfig?: ModelConfig
}

/** Holds the model options and the main (chat) session shared across the app. */
export function PromptApiProvider({
  children,
  initialConfig = DEFAULT_MODEL_CONFIG,
}: PromptApiProviderProps) {
  const logger = useApiLogger()
  const [config, setConfig] = useState(initialConfig)
  const [systemPrompt, setSystemPrompt] = useState(DEFAULT_SYSTEM_PROMPT)
  const model = useLanguageModel(config)
  const { create, destroy, session, availability } = model

  const usage = useContextUsage(session, () =>
    logger.event('contextoverflow', 'Main session dropped its oldest turns'),
  )

  const updateConfig = useCallback(
    (patch: Partial<ModelConfig>) => setConfig((current) => ({ ...current, ...patch })),
    [],
  )

  const startSession = useCallback(
    ({ systemPrompt: override }: StartSessionOptions = {}) => {
      const prompt = override ?? systemPrompt
      if (override !== undefined) setSystemPrompt(override)
      return create({
        initialPrompts: prompt.trim() ? [{ role: 'system', content: prompt }] : undefined,
      })
    },
    [create, systemPrompt],
  )

  const value = useMemo<PromptApiContextValue>(() => {
    const { create: _create, destroy: _destroy, ...state } = model
    return {
      ...state,
      config,
      updateConfig,
      systemPrompt,
      startSession,
      destroySession: destroy,
      usage,
      modelReady: availability === 'available' || session !== null,
    }
  }, [
    model,
    config,
    updateConfig,
    systemPrompt,
    startSession,
    destroy,
    usage,
    availability,
    session,
  ])

  return <PromptApiContext value={value}>{children}</PromptApiContext>
}
