import Button from '@mui/material/Button'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import { useState } from 'react'
import { usePromptApi } from '../../context/promptApiContext'

/** Edits the system prompt, applied through initialPrompts when the session is (re)created. */
export function SystemPromptEditor() {
  const { supported, systemPrompt, session, creating, availability, startSession } = usePromptApi()
  const [draft, setDraft] = useState(systemPrompt)
  const changed = draft !== systemPrompt

  return (
    <Stack spacing={1}>
      <TextField
        label="System prompt"
        multiline
        minRows={3}
        maxRows={8}
        value={draft}
        disabled={!supported}
        onChange={(event) => setDraft(event.target.value)}
        helperText="Sent as the first initialPrompts message. Applying it starts a new session."
      />
      <div>
        <Button
          variant="outlined"
          onClick={() => void startSession({ systemPrompt: draft })}
          disabled={
            !supported ||
            creating ||
            availability === 'unavailable' ||
            (session !== null && !changed)
          }
        >
          {session ? 'Apply & restart session' : 'Start session with this prompt'}
        </Button>
      </div>
    </Stack>
  )
}
