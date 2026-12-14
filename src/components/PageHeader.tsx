import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import type { ReactNode } from 'react'

export interface PageHeaderProps {
  /** Used for the heading id (`<id>-title`) so sections can be labelled and focused. */
  id: string
  title: string
  description: ReactNode
  actions?: ReactNode
}

export function PageHeader({ id, title, description, actions }: PageHeaderProps) {
  return (
    <Stack
      direction={{ xs: 'column', sm: 'row' }}
      spacing={2}
      sx={{ mb: 3, justifyContent: 'space-between', alignItems: { sm: 'flex-start' } }}
    >
      <div>
        <Typography id={`${id}-title`} variant="h1" tabIndex={-1} sx={{ mb: 1, outline: 'none' }}>
          {title}
        </Typography>
        <Typography color="text.secondary">{description}</Typography>
      </div>
      {actions && (
        <Stack direction="row" spacing={1} sx={{ flexShrink: 0 }}>
          {actions}
        </Stack>
      )}
    </Stack>
  )
}
