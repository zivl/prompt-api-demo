/**
 * Maps errors thrown by the Prompt API (mostly DOMExceptions) to messages a
 * person can act on. Matching is by `name`, which is stable across Chrome
 * versions, rather than by class or message text.
 */

export type PromptApiErrorKind =
  | 'api-missing'
  | 'not-supported'
  | 'quota-exceeded'
  | 'aborted'
  | 'not-allowed'
  | 'invalid-state'
  | 'unknown'

export interface PromptApiErrorInfo {
  kind: PromptApiErrorKind
  title: string
  message: string
  /** QuotaExceededError only: tokens the input needed. */
  requested?: number
  /** QuotaExceededError only: tokens that were available. */
  contextWindow?: number
}

/** Thrown by the wrapper when `LanguageModel` is not exposed at all. */
export class PromptApiMissingError extends Error {
  override name = 'PromptApiMissingError'

  constructor() {
    super('LanguageModel is not available in this browser.')
  }
}

export function getErrorName(error: unknown): string | undefined {
  if (typeof error === 'object' && error !== null && 'name' in error) {
    const { name } = error
    return typeof name === 'string' ? name : undefined
  }
  return undefined
}

function getErrorMessage(error: unknown): string {
  if (error instanceof Error || error instanceof DOMException) return error.message
  if (typeof error === 'string') return error
  return 'Unknown error'
}

function readNumber(error: unknown, key: 'requested' | 'contextWindow'): number | undefined {
  if (typeof error !== 'object' || error === null || !(key in error)) return undefined
  const value: unknown = (error as Record<typeof key, unknown>)[key]
  return typeof value === 'number' ? value : undefined
}

export function isAbortError(error: unknown): boolean {
  return getErrorName(error) === 'AbortError'
}

export function createAbortError(message = 'The operation was aborted.'): DOMException {
  return new DOMException(message, 'AbortError')
}

export function mapPromptApiError(error: unknown): PromptApiErrorInfo {
  if (error instanceof PromptApiMissingError) {
    return {
      kind: 'api-missing',
      title: 'Prompt API not available',
      message:
        'This browser does not expose LanguageModel. Use Chrome on desktop with the built-in model enabled.',
    }
  }

  switch (getErrorName(error)) {
    case 'NotSupportedError':
      return {
        kind: 'not-supported',
        title: 'Not supported with these options',
        message:
          'The on-device model cannot handle the requested input, output or language here. Try different options. Audio input also requires a GPU.',
      }
    case 'QuotaExceededError': {
      const requested = readNumber(error, 'requested')
      const contextWindow = readNumber(error, 'contextWindow')
      const detail =
        requested !== undefined && contextWindow !== undefined
          ? ` It needs ${requested.toLocaleString('en-US')} tokens, but the context window holds ${contextWindow.toLocaleString('en-US')}.`
          : ''
      return {
        kind: 'quota-exceeded',
        title: 'Prompt too large for the context window',
        message: `The input does not fit even after dropping older turns, so nothing was sent.${detail}`,
        requested,
        contextWindow,
      }
    }
    case 'AbortError':
      return { kind: 'aborted', title: 'Stopped', message: 'The request was cancelled.' }
    case 'NotAllowedError':
      return {
        kind: 'not-allowed',
        title: 'Click required',
        message:
          'Starting the model, and its first download, must come from a click or key press. Press the button again.',
      }
    case 'InvalidStateError':
      return {
        kind: 'invalid-state',
        title: 'Session no longer usable',
        message: 'This session was destroyed. Start a new session and try again.',
      }
    default:
      return { kind: 'unknown', title: 'Something went wrong', message: getErrorMessage(error) }
  }
}
