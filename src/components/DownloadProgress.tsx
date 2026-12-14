import Box from '@mui/material/Box'
import LinearProgress from '@mui/material/LinearProgress'
import Typography from '@mui/material/Typography'

export interface DownloadProgressProps {
  creating: boolean
  /** `loaded` from downloadprogress (0 to 1), or null before the first event. */
  progress: number | null
}

/** Progress for create(): determinate while downloading, indeterminate otherwise. */
export function DownloadProgress({ creating, progress }: DownloadProgressProps) {
  if (!creating) return null
  const downloading = progress !== null && progress < 1
  const percent = progress === null ? 0 : Math.round(progress * 100)
  const label =
    progress === null
      ? 'Starting session…'
      : downloading
        ? `Downloading model: ${percent}%`
        : 'Download complete. Loading the model…'

  return (
    <Box role="status" sx={{ mt: 2 }}>
      <Typography variant="body2" sx={{ mb: 0.5 }}>
        {label}
      </Typography>
      <LinearProgress
        variant={downloading ? 'determinate' : 'indeterminate'}
        value={downloading ? percent : undefined}
        aria-label="Model download progress"
      />
    </Box>
  )
}
