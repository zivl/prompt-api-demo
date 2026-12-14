import { act, renderHook, waitFor } from '@testing-library/react'
import { installFakeLanguageModel } from '../test/fakeLanguageModel'
import { usePromptStream, type StreamResult } from './usePromptStream'

async function setup(response = 'alpha beta gamma') {
  const fake = installFakeLanguageModel({ respond: () => response, manualStreaming: true })
  const session = await fake.LanguageModel.create()
  const hook = renderHook(() => usePromptStream())
  return { fake, session, ...hook }
}

describe('usePromptStream', () => {
  it('exposes partial text as chunks arrive', async () => {
    const { fake, session, result } = await setup()
    let pending: Promise<StreamResult> = Promise.resolve({ status: 'done', text: '', error: null })
    act(() => {
      pending = result.current.start(session, 'hi')
    })
    expect(result.current.isStreaming).toBe(true)

    act(() => fake.releaseChunks(1))
    await waitFor(() => expect(result.current.text).toBe('alpha '))
    expect(result.current.status).toBe('streaming')

    await act(async () => {
      fake.releaseChunks(2)
      await expect(pending).resolves.toEqual({
        status: 'done',
        text: 'alpha beta gamma',
        error: null,
      })
    })
    expect(result.current.status).toBe('done')
    expect(result.current.isStreaming).toBe(false)
  })

  it('reports the text so far to onText after every chunk', async () => {
    const fake = installFakeLanguageModel({ respond: () => 'alpha beta gamma' })
    const session = await fake.LanguageModel.create()
    const { result } = renderHook(() => usePromptStream())
    const onText = vi.fn()
    await act(() => result.current.start(session, 'hi', {}, onText))
    expect(onText.mock.calls.map(([text]) => text as string)).toEqual([
      'alpha ',
      'alpha beta ',
      'alpha beta gamma',
    ])
  })

  it('stops through the AbortController and keeps the partial text', async () => {
    const { fake, session, result } = await setup()
    let pending: Promise<StreamResult> = Promise.resolve({ status: 'done', text: '', error: null })
    act(() => {
      pending = result.current.start(session, 'hi')
    })
    act(() => fake.releaseChunks(1))
    await waitFor(() => expect(result.current.text).toBe('alpha '))

    await act(async () => {
      result.current.stop()
      await expect(pending).resolves.toMatchObject({ status: 'aborted', text: 'alpha ' })
    })
    expect(result.current.status).toBe('aborted')
    expect(fake.promptCalls[0]?.options?.signal?.aborted).toBe(true)
  })

  it('maps stream errors', async () => {
    const { fake, session, result } = await setup()
    fake.failNext('prompt', new DOMException('nope', 'NotSupportedError'))
    await act(async () => {
      await result.current.start(session, 'hi')
    })
    expect(result.current.status).toBe('error')
    expect(result.current.error?.kind).toBe('not-supported')
  })

  it('aborts the stream on unmount', async () => {
    const { fake, session, result, unmount } = await setup()
    let pending: Promise<StreamResult> = Promise.resolve({ status: 'done', text: '', error: null })
    act(() => {
      pending = result.current.start(session, 'hi')
    })
    unmount()
    await expect(pending).resolves.toMatchObject({ status: 'aborted' })
    expect(fake.promptCalls[0]?.options?.signal?.aborted).toBe(true)
  })

  it('resets to idle', async () => {
    const { fake, session, result } = await setup('done')
    await act(async () => {
      fake.releaseChunks(1)
      await result.current.start(session, 'hi')
    })
    act(() => result.current.reset())
    expect(result.current).toMatchObject({ status: 'idle', text: '', error: null })
  })
})
