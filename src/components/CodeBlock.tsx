import Box from '@mui/material/Box'
import { MONO_FONT_FAMILY } from '../theme/theme'

export interface CodeBlockProps {
  code: string
  label?: string
  maxHeight?: number | string
}

/** Scrollable monospace block. Focusable so keyboard users can scroll it. */
export function CodeBlock({ code, label = 'Code', maxHeight = 420 }: CodeBlockProps) {
  return (
    <Box
      component="pre"
      tabIndex={0}
      aria-label={label}
      sx={{
        m: 0,
        p: 2,
        maxHeight,
        overflow: 'auto',
        borderRadius: 1,
        bgcolor: 'action.hover',
        fontFamily: MONO_FONT_FAMILY,
        fontSize: 13,
        lineHeight: 1.5,
        whiteSpace: 'pre',
      }}
    >
      <code>{code}</code>
    </Box>
  )
}
