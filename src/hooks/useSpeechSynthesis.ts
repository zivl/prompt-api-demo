import { useCallback, useEffect, useRef, useState } from 'react'

function isSpeechSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance === 'function'
  )
}

export interface SpeakOptions {
  lang: string
  voice?: SpeechSynthesisVoice | null
}

/**
 * Reads text aloud with the Web Speech API. Utterances queue in the browser,
 * so a streamed reply can be spoken sentence by sentence. Speech is cancelled
 * on unmount.
 */
export function useSpeechSynthesis() {
  const [supported] = useState(isSpeechSupported)
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>(() =>
    supported ? window.speechSynthesis.getVoices() : [],
  )
  const [speaking, setSpeaking] = useState(false)
  const pendingRef = useRef(0)

  useEffect(() => {
    if (!supported) return
    const synth = window.speechSynthesis
    // Many browsers load voices asynchronously.
    const update = () => setVoices(synth.getVoices())
    synth.addEventListener('voiceschanged', update)
    return () => {
      synth.removeEventListener('voiceschanged', update)
      synth.cancel()
    }
  }, [supported])

  const speak = useCallback(
    (text: string, { lang, voice }: SpeakOptions) => {
      if (!supported || !text.trim()) return
      const utterance = new SpeechSynthesisUtterance(text)
      utterance.lang = lang
      if (voice) utterance.voice = voice
      const done = () => {
        pendingRef.current = Math.max(0, pendingRef.current - 1)
        if (pendingRef.current === 0) setSpeaking(false)
      }
      utterance.onend = done
      utterance.onerror = done
      pendingRef.current += 1
      setSpeaking(true)
      window.speechSynthesis.speak(utterance)
    },
    [supported],
  )

  const cancel = useCallback(() => {
    if (!supported) return
    pendingRef.current = 0
    window.speechSynthesis.cancel()
    setSpeaking(false)
  }, [supported])

  return { supported, voices, speaking, speak, cancel }
}
