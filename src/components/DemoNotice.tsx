import Alert from '@mui/material/Alert'
import AlertTitle from '@mui/material/AlertTitle'
import Link from '@mui/material/Link'
import { usePromptApi } from '../context/promptApiContext'
import { StartSessionButton } from './StartSessionButton'

export interface DemoNoticeProps {
  /** Whether the demo needs the model downloaded (all demos do except the status page). */
  needsModel?: boolean
}

/** Explains why a demo is disabled: API missing, or model not downloaded yet. */
export function DemoNotice({ needsModel = true }: DemoNoticeProps) {
  const { supported, modelReady, availability, checkingAvailability } = usePromptApi()

  if (!supported) {
    return (
      <Alert severity="warning" sx={{ mb: 3 }}>
        <AlertTitle>Demo disabled</AlertTitle>
        This browser does not expose the Prompt API. See{' '}
        <Link href="#status">Status &amp; setup</Link> for the requirements.
      </Alert>
    )
  }
  // Wait for the first availability() result instead of flashing a "not ready" notice.
  if (needsModel && !modelReady && !(checkingAvailability && availability === null)) {
    return (
      <Alert
        severity={availability === 'unavailable' ? 'error' : 'info'}
        sx={{ mb: 3 }}
        action={availability === 'unavailable' ? undefined : <StartSessionButton size="small" />}
      >
        <AlertTitle>Model not ready</AlertTitle>
        {availability === 'unavailable'
          ? 'The model is unavailable for the current options. Adjust them on the Status & setup page.'
          : 'Download the on-device model to try this demo. The first download can take a while.'}
      </Alert>
    )
  }
  return null
}
