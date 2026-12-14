import Box from '@mui/material/Box'
import Paper from '@mui/material/Paper'
import Typography from '@mui/material/Typography'
import type { ReactNode } from 'react'

export interface MessageBubbleProps {
  role: LanguageModelMessageRole
  text: string
  /** Extra caption next to the role, e.g. "stopped" or "appended". */
  note?: ReactNode
  streaming?: boolean
}

const ROLE_LABEL: Record<LanguageModelMessageRole, string> = {
  user: 'You',
  assistant: 'Assistant',
  system: 'System',
}

export function MessageBubble({ role, text, note, streaming = false }: MessageBubbleProps) {
  const isUser = role === 'user'
  return (
    <Box
      sx={{ alignSelf: isUser ? 'flex-end' : 'flex-start', maxWidth: { xs: '92%', sm: '80%' } }}
    >
      <Typography variant="caption" color="text.secondary" component="p" sx={{ mb: 0.25 }}>
        {ROLE_LABEL[role]}
        {note && <> · {note}</>}
        {streaming && ' · writing…'}
      </Typography>
      <Paper
        elevation={0}
        sx={{
          px: 2,
          py: 1.25,
          borderRadius: 2,
          bgcolor: isUser ? 'primary.main' : role === 'system' ? 'transparent' : 'action.hover',
          color: isUser ? 'primary.contrastText' : 'text.primary',
          border: role === 'system' ? 1 : 0,
          borderColor: 'divider',
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
        }}
      >
        <Typography variant="body1">{text || (streaming ? '…' : '')}</Typography>
      </Paper>
    </Box>
  )
}
