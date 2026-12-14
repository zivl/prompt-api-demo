import { getErrorName, isAbortError, mapPromptApiError, PromptApiMissingError } from './errors'
import { createQuotaExceededError } from '../test/fakeLanguageModel'

describe('mapPromptApiError', () => {
  it.each([
    ['NotSupportedError', 'not-supported'],
    ['AbortError', 'aborted'],
    ['NotAllowedError', 'not-allowed'],
    ['InvalidStateError', 'invalid-state'],
  ] as const)('maps %s DOMExceptions to %s', (name, kind) => {
    expect(mapPromptApiError(new DOMException('x', name)).kind).toBe(kind)
  })

  it('reads requested and contextWindow from QuotaExceededError', () => {
    const info = mapPromptApiError(createQuotaExceededError(5000, 4096))
    expect(info).toMatchObject({ kind: 'quota-exceeded', requested: 5000, contextWindow: 4096 })
    expect(info.message).toContain('5,000 tokens')
    expect(info.message).toContain('4,096')
  })

  it('handles QuotaExceededError without the extra fields', () => {
    const info = mapPromptApiError(new DOMException('full', 'QuotaExceededError'))
    expect(info.kind).toBe('quota-exceeded')
    expect(info.requested).toBeUndefined()
  })

  it('maps a missing API', () => {
    expect(mapPromptApiError(new PromptApiMissingError()).kind).toBe('api-missing')
  })

  it('falls back to the original message for unknown errors', () => {
    expect(mapPromptApiError(new Error('boom'))).toMatchObject({ kind: 'unknown', message: 'boom' })
    expect(mapPromptApiError('plain')).toMatchObject({ kind: 'unknown', message: 'plain' })
    expect(mapPromptApiError(42).message).toBe('Unknown error')
  })
})

describe('error helpers', () => {
  it('reads error names defensively', () => {
    expect(getErrorName(new DOMException('x', 'AbortError'))).toBe('AbortError')
    expect(getErrorName({ name: 7 })).toBeUndefined()
    expect(getErrorName(null)).toBeUndefined()
    expect(isAbortError(new DOMException('x', 'AbortError'))).toBe(true)
    expect(isAbortError(new Error('x'))).toBe(false)
  })
})
