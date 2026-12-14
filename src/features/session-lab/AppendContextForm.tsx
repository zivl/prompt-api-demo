import AddCommentOutlined from '@mui/icons-material/AddCommentOutlined'
import Button from '@mui/material/Button'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import { useState } from 'react'
import type { PaneId } from './useSessionLab'

export interface AppendContextFormProps {
  hasClone: boolean
  disabled: boolean
  onAppend: (target: PaneId, role: 'user' | 'assistant', text: string) => void
}

/** session.append(): adds context without asking the model for a reply. */
export function AppendContextForm({ hasClone, disabled, onAppend }: AppendContextFormProps) {
  const [target, setTarget] = useState<PaneId>('original')
  const [role, setRole] = useState<'user' | 'assistant'>('user')
  const [text, setText] = useState('Context: my name is Ada and I prefer metric units.')
  const effectiveTarget = hasClone ? target : 'original'

  return (
    <Stack
      component="form"
      direction={{ xs: 'column', md: 'row' }}
      spacing={1}
      onSubmit={(event) => {
        event.preventDefault()
        if (text.trim()) onAppend(effectiveTarget, role, text.trim())
      }}
    >
      <TextField
        select
        size="small"
        label="Append to"
        value={effectiveTarget}
        onChange={(event) => setTarget(event.target.value === 'clone' ? 'clone' : 'original')}
        disabled={disabled}
        sx={{ minWidth: 150 }}
      >
        <MenuItem value="original">Original</MenuItem>
        <MenuItem value="clone" disabled={!hasClone}>
          Clone
        </MenuItem>
      </TextField>
      <TextField
        select
        size="small"
        label="Role"
        value={role}
        onChange={(event) => setRole(event.target.value === 'assistant' ? 'assistant' : 'user')}
        disabled={disabled}
        sx={{ minWidth: 130 }}
      >
        <MenuItem value="user">user</MenuItem>
        <MenuItem value="assistant">assistant</MenuItem>
      </TextField>
      <TextField
        size="small"
        label="Context message"
        value={text}
        onChange={(event) => setText(event.target.value)}
        disabled={disabled}
      />
      <Button
        type="submit"
        variant="outlined"
        startIcon={<AddCommentOutlined />}
        disabled={disabled || !text.trim()}
        sx={{ flexShrink: 0 }}
      >
        Append
      </Button>
    </Stack>
  )
}
