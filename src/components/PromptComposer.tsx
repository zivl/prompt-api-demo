import SendRounded from '@mui/icons-material/SendRounded'
import StopRounded from '@mui/icons-material/StopRounded'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import TextField from '@mui/material/TextField'
import { useState, type ReactNode } from 'react'

export interface PromptComposerProps {
  label?: string
  placeholder?: string
  disabled?: boolean
  busy?: boolean
  onSend: (text: string) => void
  /** Shows a Stop button while busy when provided. */
  onStop?: () => void
  /** Extra buttons next to Send. They receive the current draft. */
  extraActions?: (draft: string) => ReactNode
}

/** Message box: Enter sends, Shift+Enter adds a new line. */
export function PromptComposer({
  label = 'Message',
  placeholder = 'Type a message. Enter sends, Shift+Enter adds a line.',
  disabled = false,
  busy = false,
  onSend,
  onStop,
  extraActions,
}: PromptComposerProps) {
  const [draft, setDraft] = useState('')
  const canSend = !disabled && !busy && draft.trim() !== ''

  const submit = () => {
    if (!canSend) return
    onSend(draft.trim())
    setDraft('')
  }

  return (
    <Box
      component="form"
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
      sx={{
        display: 'flex',
        gap: 1,
        alignItems: 'flex-start',
        flexWrap: { xs: 'wrap', sm: 'nowrap' },
      }}
    >
      <TextField
        label={label}
        placeholder={placeholder}
        multiline
        maxRows={6}
        size="small"
        value={draft}
        disabled={disabled}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault()
            submit()
          }
        }}
      />
      {extraActions?.(draft)}
      {busy && onStop ? (
        <Button variant="outlined" color="error" startIcon={<StopRounded />} onClick={onStop}>
          Stop
        </Button>
      ) : (
        <Button type="submit" variant="contained" endIcon={<SendRounded />} disabled={!canSend}>
          Send
        </Button>
      )}
    </Box>
  )
}
