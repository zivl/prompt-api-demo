import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { useEffect, useRef } from 'react'
import { MessageBubble } from '../../components/MessageBubble'
import type { ChatMessage } from './useChat'

export interface ChatMessageListProps {
  messages: ChatMessage[]
  /** Text of the reply being streamed, or null. */
  streamingText: string | null
}

const STATUS_NOTE = { complete: undefined, stopped: 'stopped', error: 'failed' } as const

export function ChatMessageList({ messages, streamingText }: ChatMessageListProps) {
  const containerRef = useRef<HTMLDivElement>(null)

  // Keep the newest text in view as messages and chunks arrive.
  useEffect(() => {
    const container = containerRef.current
    if (container) container.scrollTop = container.scrollHeight
  }, [messages, streamingText])

  return (
    <Box
      ref={containerRef}
      role="log"
      aria-live="polite"
      aria-label="Conversation"
      sx={{
        height: { xs: '50vh', md: 460 },
        overflowY: 'auto',
        p: 2,
        display: 'flex',
        flexDirection: 'column',
        gap: 1.5,
      }}
    >
      {messages.length === 0 && streamingText === null && (
        <Typography color="text.secondary" sx={{ m: 'auto' }}>
          No messages yet. Say hello.
        </Typography>
      )}
      {messages.map((message) => (
        <MessageBubble
          key={message.id}
          role={message.role}
          text={message.text}
          note={STATUS_NOTE[message.status]}
        />
      ))}
      {streamingText !== null && <MessageBubble role="assistant" text={streamingText} streaming />}
    </Box>
  )
}
