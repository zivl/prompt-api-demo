import { act, renderHook } from '@testing-library/react'
import { fakeStream, restoreMediaStubs, stubMicrophone } from '../test/mediaStubs'
import { useAudioRecorder } from './useAudioRecorder'

describe('useAudioRecorder', () => {
  afterEach(() => {
    vi.useRealTimers()
    restoreMediaStubs()
  })

  it('is unsupported without MediaRecorder', () => {
    const { result } = renderHook(() => useAudioRecorder())
    expect(result.current.supported).toBe(false)
  })

  it('stops by itself after the maximum duration and delivers the recording', async () => {
    vi.useFakeTimers()
    const stopTrack = vi.fn()
    stubMicrophone(() => Promise.resolve(fakeStream(stopTrack)))
    const onRecorded = vi.fn()
    const { result } = renderHook(() => useAudioRecorder())

    await act(() => result.current.start(onRecorded, { maxDurationMs: 1000 }))
    expect(result.current.status).toBe('recording')

    act(() => {
      vi.advanceTimersByTime(500)
    })
    expect(result.current.elapsedMs).toBeGreaterThanOrEqual(500)
    expect(onRecorded).not.toHaveBeenCalled()

    act(() => {
      vi.advanceTimersByTime(600)
    })
    expect(result.current.status).toBe('idle')
    expect(stopTrack).toHaveBeenCalled()
    expect(onRecorded).toHaveBeenCalledWith({
      blob: expect.any(Blob) as unknown,
      durationMs: expect.any(Number) as unknown,
    })
  })

  it('releases the microphone without delivering a recording on unmount', async () => {
    const stopTrack = vi.fn()
    stubMicrophone(() => Promise.resolve(fakeStream(stopTrack)))
    const onRecorded = vi.fn()
    const { result, unmount } = renderHook(() => useAudioRecorder())
    await act(() => result.current.start(onRecorded))
    unmount()
    expect(stopTrack).toHaveBeenCalled()
    expect(onRecorded).not.toHaveBeenCalled()
  })
})
