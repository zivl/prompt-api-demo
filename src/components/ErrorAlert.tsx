import Alert from '@mui/material/Alert'
import AlertTitle from '@mui/material/AlertTitle'
import Box from '@mui/material/Box'
import type { SxProps, Theme } from '@mui/material/styles'
import type { PromptApiErrorInfo } from '../api/errors'
import { formatTokens } from '../lib/contextUsage'

export interface ErrorAlertProps {
  error: PromptApiErrorInfo
  onClose?: () => void
  sx?: SxProps<Theme>
}

export function ErrorAlert({ error, onClose, sx }: ErrorAlertProps) {
  const { requested, contextWindow } = error
  return (
    <Alert severity={error.kind === 'aborted' ? 'info' : 'error'} onClose={onClose} sx={sx}>
      <AlertTitle>{error.title}</AlertTitle>
      {error.message}
      {requested !== undefined && contextWindow !== undefined && (
        <Box
          component="dl"
          sx={{ display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 2, mt: 1, mb: 0 }}
        >
          <dt>requested</dt>
          <Box component="dd" sx={{ m: 0 }}>
            {formatTokens(requested)} tokens
          </Box>
          <dt>contextWindow</dt>
          <Box component="dd" sx={{ m: 0 }}>
            {formatTokens(contextWindow)} tokens
          </Box>
        </Box>
      )}
    </Alert>
  )
}
