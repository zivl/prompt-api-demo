import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded'
import Button, { type ButtonProps } from '@mui/material/Button'
import CircularProgress from '@mui/material/CircularProgress'
import { usePromptApi } from '../context/promptApiContext'

export interface StartSessionButtonProps {
  size?: ButtonProps['size']
}

/**
 * Creates the main session. create() must run inside the click handler: the
 * first call downloads the model and requires user activation.
 */
export function StartSessionButton({ size = 'medium' }: StartSessionButtonProps) {
  const { supported, availability, checkingAvailability, creating, session, startSession } =
    usePromptApi()

  const label = creating
    ? 'Starting…'
    : availability === 'downloadable'
      ? 'Enable model (download) & start session'
      : availability === 'downloading'
        ? 'Start session when download completes'
        : session
          ? 'Restart session'
          : 'Start session'

  const disabled =
    !supported ||
    creating ||
    availability === 'unavailable' ||
    (checkingAvailability && availability === null)

  return (
    <Button
      variant="contained"
      size={size}
      disabled={disabled}
      onClick={() => void startSession()}
      startIcon={creating ? <CircularProgress size={16} color="inherit" /> : <PlayArrowRounded />}
    >
      {label}
    </Button>
  )
}
