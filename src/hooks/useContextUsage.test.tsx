import { act, renderHook } from '@testing-library/react'
import { promptOnce } from '../api/promptApi'
import { installFakeLanguageModel } from '../test/fakeLanguageModel'
import { useContextUsage } from './useContextUsage'

describe('useContextUsage', () => {
  it('reports nothing without a session', () => {
    const { result } = renderHook(() => useContextUsage(null))
    expect(result.current).toEqual({
      usage: null,
      window: null,
      percent: null,
      label: 'Not reported by this browser',
    })
  })

  it('re-reads usage after prompts made through the wrapper', async () => {
    const fake = installFakeLanguageModel({ contextWindow: 100 })
    const session = await fake.LanguageModel.create({
      initialPrompts: [{ role: 'system', content: 'one two' }],
    })
    const { result } = renderHook(() => useContextUsage(session))
    expect(result.current.usage).toBe(2)
    expect(result.current.label).toBe('2 / 100 tokens (2%)')

    await act(() => promptOnce(session, 'three four'))
    // 2 (system) + 2 (prompt) + 3 ("Echo: three four" reply)
    expect(result.current.usage).toBe(7)
    expect(result.current.percent).toBeCloseTo(7)
  })

  it('updates and notifies on contextoverflow', async () => {
    const fake = installFakeLanguageModel({ contextWindow: 12 })
    const session = await fake.LanguageModel.create({
      initialPrompts: [{ role: 'system', content: 'sys' }],
    })
    const onOverflow = vi.fn()
    const { result } = renderHook(() => useContextUsage(session, onOverflow))

    await act(() => promptOnce(session, 'a b c d'))
    expect(onOverflow).not.toHaveBeenCalled()
    await act(() => promptOnce(session, 'e f g h'))
    expect(onOverflow).toHaveBeenCalledTimes(1)
    // After the overflow only the system prompt and the newest turn remain.
    expect(result.current.usage).toBe(1 + 4 + 5)
  })

  it('stops listening when the session changes', async () => {
    const fake = installFakeLanguageModel()
    const first = await fake.LanguageModel.create()
    const second = await fake.LanguageModel.create()
    const onOverflow = vi.fn()
    const { rerender } = renderHook(({ session }) => useContextUsage(session, onOverflow), {
      initialProps: { session: first },
    })
    rerender({ session: second })
    act(() => {
      first.dispatchEvent(new Event('contextoverflow'))
    })
    expect(onOverflow).not.toHaveBeenCalled()
    act(() => {
      second.dispatchEvent(new Event('contextoverflow'))
    })
    expect(onOverflow).toHaveBeenCalledTimes(1)
  })
})
