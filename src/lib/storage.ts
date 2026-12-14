/**
 * Saves and restores text conversations in localStorage. Every access is
 * wrapped in try/catch: storage can be disabled, full, or hold stale data.
 */

export const CONVERSATION_STORAGE_KEY = 'prompt-api-playground:conversation'

export interface TextMessage {
  role: LanguageModelMessageRole
  content: string
}

export interface SavedConversation {
  version: 1
  savedAt: string
  messages: TextMessage[]
}

export type StorageResult<T> = { ok: true; value: T } | { ok: false; error: string }

const ROLES = new Set<string>(['system', 'user', 'assistant'])

function isTextMessage(value: unknown): value is TextMessage {
  if (typeof value !== 'object' || value === null) return false
  const { role, content } = value as Record<string, unknown>
  return typeof role === 'string' && ROLES.has(role) && typeof content === 'string'
}

function isSavedConversation(value: unknown): value is SavedConversation {
  if (typeof value !== 'object' || value === null) return false
  const { version, savedAt, messages } = value as Record<string, unknown>
  return (
    version === 1 &&
    typeof savedAt === 'string' &&
    Array.isArray(messages) &&
    messages.every(isTextMessage)
  )
}

function describe(error: unknown): string {
  return error instanceof Error ? error.message : 'Storage is unavailable.'
}

export function saveConversation(
  messages: TextMessage[],
  key = CONVERSATION_STORAGE_KEY,
): StorageResult<SavedConversation> {
  const saved: SavedConversation = { version: 1, savedAt: new Date().toISOString(), messages }
  try {
    localStorage.setItem(key, JSON.stringify(saved))
    return { ok: true, value: saved }
  } catch (error) {
    return { ok: false, error: `Could not save: ${describe(error)}` }
  }
}

/** Returns `ok: true` with `null` when nothing is saved. */
export function loadConversation(
  key = CONVERSATION_STORAGE_KEY,
): StorageResult<SavedConversation | null> {
  let raw: string | null
  try {
    raw = localStorage.getItem(key)
  } catch (error) {
    return { ok: false, error: `Could not read storage: ${describe(error)}` }
  }
  if (raw === null) return { ok: true, value: null }
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!isSavedConversation(parsed)) {
      return { ok: false, error: 'The saved conversation has an unexpected format.' }
    }
    return { ok: true, value: parsed }
  } catch {
    return { ok: false, error: 'The saved conversation is not valid JSON.' }
  }
}

export function clearConversation(key = CONVERSATION_STORAGE_KEY): StorageResult<null> {
  try {
    localStorage.removeItem(key)
    return { ok: true, value: null }
  } catch (error) {
    return { ok: false, error: `Could not clear storage: ${describe(error)}` }
  }
}

/**
 * initialPrompts only accepts a system message in first position, so any
 * other system message is dropped when restoring.
 */
export function toInitialPrompts(messages: TextMessage[]): LanguageModelMessage[] {
  return messages
    .filter((message, index) => message.role !== 'system' || index === 0)
    .map(({ role, content }) => ({ role, content }))
}
