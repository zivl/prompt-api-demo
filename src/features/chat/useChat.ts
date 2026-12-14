import { useCallback, useState } from 'react'
import { usePromptStream } from '../../hooks/usePromptStream'
import { createId } from '../../lib/ids'

export type ChatMessageStatus = 'complete' | 'stopped' | 'error'

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  status: ChatMessageStatus
}

interface Transcript {
  /** The session these messages belong to. A new session starts an empty transcript. */
  session: LanguageModel | null
  messages: ChatMessage[]
}

const EMPTY: ChatMessage[] = []

export function buildChatInput(text: string, prefill: string | null): LanguageModelPrompt {
  if (!prefill) return text
  return [
    { role: 'user', content: text },
    { role: 'assistant', content: prefill, prefix: true },
  ]
}

/** Multi-turn chat over one session, streaming each reply. */
export function useChat(session: LanguageModel | null) {
  const stream = usePromptStream()
  const { start } = stream
  const [transcript, setTranscript] = useState<Transcript>({ session, messages: [] })
  const [activePrefill, setActivePrefill] = useState<string | null>(null)

  const messages = transcript.session === session ? transcript.messages : EMPTY

  const add = useCallback((owner: LanguageModel, message: ChatMessage) => {
    setTranscript((current) => ({
      session: owner,
      messages: [...(current.session === owner ? current.messages : []), message],
    }))
  }, [])

  const send = useCallback(
    async (text: string, prefill: string | null) => {
      if (!session || !text.trim()) return
      add(session, { id: createId('user'), role: 'user', text, status: 'complete' })
      setActivePrefill(prefill)
      const result = await start(session, buildChatInput(text, prefill))
      setActivePrefill(null)
      if (result.status === 'error' && !result.text) return
      add(session, {
        id: createId('assistant'),
        role: 'assistant',
        // With prefill, the model continues the prefix, so show both.
        text: `${prefill ?? ''}${result.text}`,
        status:
          result.status === 'done' ? 'complete' : result.status === 'aborted' ? 'stopped' : 'error',
      })
    },
    [session, start, add],
  )

  return {
    messages,
    send,
    stop: stream.stop,
    isStreaming: stream.isStreaming,
    /** Prefill plus streamed text so far, while a reply is streaming. */
    streamingText: stream.isStreaming ? `${activePrefill ?? ''}${stream.text}` : null,
    error: stream.status === 'error' ? stream.error : null,
  }
}
