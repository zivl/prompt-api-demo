import { act, renderHook } from '@testing-library/react'
import { installFakeLanguageModel } from '../test/fakeLanguageModel'
import { useEphemeralSession } from './useEphemeralSession'

describe('useEphemeralSession', () => {
  it('destroys the session after the task, even when it fails', async () => {
    const fake = installFakeLanguageModel()
    const { result } = renderHook(() => useEphemeralSession())

    await act(async () => {
      await expect(result.current.run({}, (session) => session.prompt('hi'))).resolves.toBe(
        'Echo: hi',
      )
    })
    expect(fake.sessions[0]?.destroyed).toBe(true)

    await act(async () => {
      await expect(
        result.current.run({}, () => Promise.reject(new Error('task failed'))),
      ).rejects.toThrow('task failed')
    })
    expect(fake.sessions[1]?.destroyed).toBe(true)
  })

  it('aborts a pending create with abortAll', async () => {
    installFakeLanguageModel({ availability: 'downloadable', manualDownload: true })
    const { result } = renderHook(() => useEphemeralSession())
    let pending: Promise<string> = Promise.resolve('')
    act(() => {
      pending = result.current.run({}, (session) => session.prompt('hi'))
    })
    act(() => result.current.abortAll())
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
  })

  it('aborts running tasks on unmount', async () => {
    installFakeLanguageModel({ availability: 'downloadable', manualDownload: true })
    const { result, unmount } = renderHook(() => useEphemeralSession())
    let pending: Promise<string> = Promise.resolve('')
    act(() => {
      pending = result.current.run({}, (session) => session.prompt('hi'))
    })
    unmount()
    await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
  })
})
