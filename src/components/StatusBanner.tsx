import Alert from '@mui/material/Alert'
import AlertTitle from '@mui/material/AlertTitle'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import Link from '@mui/material/Link'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import { usePromptApi } from '../context/promptApiContext'
import { AvailabilityChip } from './AvailabilityChip'
import { ContextUsageBar } from './ContextUsageBar'
import { DownloadProgress } from './DownloadProgress'
import { ErrorAlert } from './ErrorAlert'
import { StartSessionButton } from './StartSessionButton'

/** Always-visible model status: availability, session, context usage, download progress. */
export function StatusBanner() {
  const api = usePromptApi()

  if (!api.supported) {
    return (
      <Alert severity="warning" sx={{ mb: 3 }}>
        <AlertTitle>The Prompt API is not available in this browser</AlertTitle>
        Demos are disabled. See <Link href="#status">Status &amp; setup</Link> for the Chrome
        version and hardware requirements.
      </Alert>
    )
  }

  return (
    <Paper component="section" aria-label="Model status" variant="outlined" sx={{ p: 2, mb: 3 }}>
      <Stack
        direction={{ xs: 'column', md: 'row' }}
        spacing={2}
        sx={{ alignItems: { md: 'center' } }}
      >
        <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1 }}>
          <AvailabilityChip
            supported={api.supported}
            availability={api.availability}
            checking={api.checkingAvailability}
          />
          <Chip
            label={api.session ? 'Session active' : 'No session'}
            color={api.session ? 'success' : 'default'}
            variant="outlined"
          />
        </Stack>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          {api.session && <ContextUsageBar usage={api.usage} />}
        </Box>
        {!api.session && !api.creating && <StartSessionButton size="small" />}
      </Stack>
      <DownloadProgress creating={api.creating} progress={api.downloadProgress} />
      {api.error && <ErrorAlert error={api.error} onClose={api.clearError} sx={{ mt: 2 }} />}
    </Paper>
  )
}
