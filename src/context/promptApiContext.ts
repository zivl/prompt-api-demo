import { createContext, use } from 'react'
import type { ModelConfig } from '../api/promptApi'
import type { ContextUsageState } from '../hooks/useContextUsage'
import type { LanguageModelState } from '../hooks/useLanguageModel'

export const DEFAULT_SYSTEM_PROMPT =
  'You are a helpful, concise assistant. Reply in plain text without Markdown.'

export interface StartSessionOptions {
  /** Replaces the stored system prompt before creating the session. */
  systemPrompt?: string
}

export interface PromptApiContextValue extends Omit<LanguageModelState, 'create' | 'destroy'> {
  config: ModelConfig
  updateConfig: (patch: Partial<ModelConfig>) => void
  systemPrompt: string
  /** Creates the main session with the system prompt as initialPrompts. Call from a click. */
  startSession: (options?: StartSessionOptions) => Promise<LanguageModel | null>
  destroySession: () => void
  usage: ContextUsageState
  /** True when the model is downloaded or a session exists, so demos can run. */
  modelReady: boolean
}

export const PromptApiContext = createContext<PromptApiContextValue | null>(null)

export function usePromptApi(): PromptApiContextValue {
  const value = use(PromptApiContext)
  if (!value) throw new Error('usePromptApi must be used inside PromptApiProvider')
  return value
}
