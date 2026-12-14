import Box from '@mui/material/Box'
import LinearProgress from '@mui/material/LinearProgress'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { usageSeverity } from '../lib/contextUsage'
import type { ContextUsageState } from '../hooks/useContextUsage'

const SEVERITY_COLOR = { normal: 'primary', warning: 'warning', critical: 'error' } as const

export interface ContextUsageBarProps {
  usage: ContextUsageState
  label?: string
}

/** `contextUsage / contextWindow` as a labelled progress bar. */
export function ContextUsageBar({ usage, label = 'Context usage' }: ContextUsageBarProps) {
  return (
    <Box>
      <Stack direction="row" spacing={1} sx={{ justifyContent: 'space-between', mb: 0.5 }}>
        <Typography variant="body2" color="text.secondary">
          {label}
        </Typography>
        <Typography variant="body2">{usage.label}</Typography>
      </Stack>
      <LinearProgress
        variant="determinate"
        value={usage.percent ?? 0}
        color={SEVERITY_COLOR[usageSeverity(usage.percent)]}
        aria-label={label}
        aria-valuetext={usage.label}
      />
    </Box>
  )
}
