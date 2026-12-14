import { act, renderHook } from '@testing-library/react'
import { restoreMediaStubs, stubSpeechSynthesis } from '../test/mediaStubs'
import { useSpeechSynthesis } from './useSpeechSynthesis'

describe('useSpeechSynthesis', () => {
  afterEach(restoreMediaStubs)

  it('is unsupported without speechSynthesis and does nothing', () => {
    const { result } = renderHook(() => useSpeechSynthesis())
    expect(result.current.supported).toBe(false)
    act(() => result.current.speak('Hello.', { lang: 'en' }))
    expect(result.current.speaking).toBe(false)
  })

  it('queues utterances and reports speaking until all have ended', () => {
    const speech = stubSpeechSynthesis([{ name: 'Ava', lang: 'en-US', voiceURI: 'ava' }])
    const { result } = renderHook(() => useSpeechSynthesis())
    expect(result.current.voices).toHaveLength(1)

    act(() => {
      result.current.speak('One.', { lang: 'en' })
      result.current.speak('Two.', { lang: 'en' })
      result.current.speak('   ', { lang: 'en' })
    })
    expect(speech.spoken).toEqual(['One.', 'Two.'])
    expect(result.current.speaking).toBe(true)

    act(() => speech.finishAll())
    expect(result.current.speaking).toBe(false)
  })

  it('cancels speech on demand and on unmount', () => {
    const speech = stubSpeechSynthesis()
    const { result, unmount } = renderHook(() => useSpeechSynthesis())
    act(() => result.current.speak('Long reply.', { lang: 'en' }))
    act(() => result.current.cancel())
    expect(result.current.speaking).toBe(false)
    expect(speech.synth.cancel).toHaveBeenCalledTimes(1)

    unmount()
    expect(speech.synth.cancel).toHaveBeenCalledTimes(2)
    expect(speech.synth.removeEventListener).toHaveBeenCalledWith(
      'voiceschanged',
      expect.any(Function),
    )
  })
})
