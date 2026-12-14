import { act, renderHook, waitFor } from '@testing-library/react'
import { StrictMode, type ReactNode } from 'react'
import { DEFAULT_MODEL_CONFIG, type ModelConfig } from '../api/promptApi'
import { installFakeLanguageModel } from '../test/fakeLanguageModel'
import { useLanguageModel } from './useLanguageModel'

function renderModelHook(config: ModelConfig = DEFAULT_MODEL_CONFIG, strict = false) {
  const wrapper = strict
    ? ({ children }: { children: ReactNode }) => <StrictMode>{children}</StrictMode>
    : undefined
  return renderHook(({ config: current }) => useLanguageModel(current), {
    initialProps: { config },
    wrapper,
  })
}

describe('useLanguageModel', () => {
  it('reports an unsupported browser without calling the API', async () => {
    const { result } = renderModelHook()
    expect(result.current.supported).toBe(false)
    expect(result.current.availability).toBeNull()
    expect(result.current.checkingAvailability).toBe(false)
    await act(() => result.current.create())
    expect(result.current.error?.kind).toBe('api-missing')
  })

  it('checks availability with the options and re-checks when they change', async () => {
    const fake = installFakeLanguageModel({ availability: 'downloadable' })
    const { result, rerender } = renderModelHook()
    await waitFor(() => expect(result.current.availability).toBe('downloadable'))
    expect(fake.availabilityCalls[0]).toEqual(result.current.coreOptions)

    rerender({ config: { ...DEFAULT_MODEL_CONFIG, language: 'ja' } })
    expect(result.current.availability).toBeNull()
    expect(result.current.checkingAvailability).toBe(true)
    await waitFor(() => expect(result.current.availability).toBe('downloadable'))
    expect(fake.availabilityCalls.at(-1)?.expectedInputs).toEqual([
      { type: 'text', languages: ['ja'] },
    ])
  })

  it('surfaces availability() failures', async () => {
    const fake = installFakeLanguageModel()
    fake.failNext('availability', new Error('flaky'))
    const { result } = renderModelHook()
    await waitFor(() => expect(result.current.availabilityError?.message).toBe('flaky'))
  })

  it('creates a session while reporting download progress', async () => {
    const fake = installFakeLanguageModel({ availability: 'downloadable', manualDownload: true })
    const { result } = renderModelHook()
    await waitFor(() => expect(result.current.availability).toBe('downloadable'))

    let pending: Promise<LanguageModel | null> = Promise.resolve(null)
    act(() => {
      pending = result.current.create({
        initialPrompts: [{ role: 'system', content: 'Be brief.' }],
      })
    })
    expect(result.current.creating).toBe(true)

    act(() => fake.emitDownloadProgress(0.25))
    expect(result.current.downloadProgress).toBe(0.25)

    await act(async () => {
      fake.completeDownload()
      await pending
    })
    expect(result.current.session).toBe(fake.sessions[0])
    expect(result.current.creating).toBe(false)
    expect(result.current.downloadProgress).toBeNull()
    expect(fake.createCalls[0]?.initialPrompts).toEqual([{ role: 'system', content: 'Be brief.' }])
    await waitFor(() => expect(result.current.availability).toBe('available'))
  })

  it('requires user activation when the model must be downloaded', async () => {
    installFakeLanguageModel({ availability: 'downloadable' })
    Object.defineProperty(navigator, 'userActivation', {
      value: { isActive: false, hasBeenActive: false },
      configurable: true,
    })
    try {
      const { result } = renderModelHook()
      await waitFor(() => expect(result.current.availability).toBe('downloadable'))
      await act(() => result.current.create())
      expect(result.current.error?.kind).toBe('not-allowed')
      expect(result.current.session).toBeNull()
    } finally {
      Reflect.deleteProperty(navigator, 'userActivation')
    }
  })

  it('maps create() failures', async () => {
    const fake = installFakeLanguageModel()
    fake.failNext('create', new DOMException('no', 'NotSupportedError'))
    const { result } = renderModelHook()
    await act(() => result.current.create())
    expect(result.current.error?.kind).toBe('not-supported')
    act(() => result.current.clearError())
    expect(result.current.error).toBeNull()
  })

  it('destroys the session on demand', async () => {
    const fake = installFakeLanguageModel()
    const { result } = renderModelHook()
    await act(() => result.current.create())
    act(() => result.current.destroy())
    expect(result.current.session).toBeNull()
    expect(fake.sessions[0]?.destroyed).toBe(true)
  })

  it('destroys the session when the options change', async () => {
    const fake = installFakeLanguageModel()
    const { result, rerender } = renderModelHook()
    await act(() => result.current.create())
    expect(result.current.session).not.toBeNull()
    rerender({ config: { ...DEFAULT_MODEL_CONFIG, inputs: ['text', 'image'] } })
    expect(result.current.session).toBeNull()
    expect(fake.sessions[0]?.destroyed).toBe(true)
  })

  it('aborts a pending create when the options change', async () => {
    const fake = installFakeLanguageModel({ availability: 'downloadable', manualDownload: true })
    const { result, rerender } = renderModelHook()
    await waitFor(() => expect(result.current.availability).toBe('downloadable'))
    let pending: Promise<LanguageModel | null> = Promise.resolve(null)
    act(() => {
      pending = result.current.create()
    })
    rerender({ config: { ...DEFAULT_MODEL_CONFIG, language: 'fr' } })
    await act(async () => {
      await expect(pending).resolves.toBeNull()
    })
    expect(result.current.creating).toBe(false)
    expect(result.current.error).toBeNull()
    expect(fake.sessions).toHaveLength(0)
  })

  it('destroys the session on unmount', async () => {
    const fake = installFakeLanguageModel()
    const { result, unmount } = renderModelHook()
    await act(() => result.current.create())
    unmount()
    expect(fake.sessions[0]?.destroyed).toBe(true)
  })

  it('keeps the session under StrictMode double effects', async () => {
    const fake = installFakeLanguageModel()
    const { result } = renderModelHook(DEFAULT_MODEL_CONFIG, true)
    await waitFor(() => expect(result.current.availability).toBe('available'))
    await act(() => result.current.create())
    expect(result.current.session).toBe(fake.sessions[0])
    expect(fake.sessions[0]?.destroyed).toBe(false)
  })

  it('passes samplingMode only when the browser supports it', async () => {
    const fake = installFakeLanguageModel({ samplingModeSupported: true })
    const { result } = renderModelHook({ ...DEFAULT_MODEL_CONFIG, samplingMode: 'creative' })
    expect(result.current.samplingModeSupported).toBe(true)
    await act(() => result.current.create())
    expect(fake.createCalls[0]?.samplingMode).toBe('creative')
  })
})
