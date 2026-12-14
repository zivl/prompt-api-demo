import {
  clearConversation,
  CONVERSATION_STORAGE_KEY,
  loadConversation,
  saveConversation,
  toInitialPrompts,
} from './storage'

describe('conversation storage', () => {
  it('round-trips a conversation', () => {
    const messages = [
      { role: 'system', content: 'Be brief.' },
      { role: 'user', content: 'Hi' },
    ] as const
    const saved = saveConversation([...messages])
    expect(saved.ok).toBe(true)
    const loaded = loadConversation()
    expect(loaded.ok && loaded.value?.messages).toEqual(messages)
  })

  it('returns null when nothing is saved', () => {
    expect(loadConversation()).toEqual({ ok: true, value: null })
  })

  it('rejects malformed data', () => {
    const errorOf = () => {
      const result = loadConversation()
      return result.ok ? null : result.error
    }
    localStorage.setItem(CONVERSATION_STORAGE_KEY, '{oops')
    expect(errorOf()).toContain('not valid JSON')
    localStorage.setItem(
      CONVERSATION_STORAGE_KEY,
      JSON.stringify({ version: 1, messages: [{ role: 'x' }] }),
    )
    expect(errorOf()).toContain('unexpected format')
  })

  it('reports storage failures instead of throwing', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError')
    })
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error('SecurityError')
    })
    expect(saveConversation([])).toMatchObject({ ok: false })
    expect(loadConversation()).toMatchObject({ ok: false })
    expect(clearConversation()).toMatchObject({ ok: false })
  })

  it('keeps a system message only in first position for initialPrompts', () => {
    expect(
      toInitialPrompts([
        { role: 'system', content: 'a' },
        { role: 'user', content: 'b' },
        { role: 'system', content: 'c' },
      ]),
    ).toEqual([
      { role: 'system', content: 'a' },
      { role: 'user', content: 'b' },
    ])
  })
})
