import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded'
import StopRounded from '@mui/icons-material/StopRounded'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import CircularProgress from '@mui/material/CircularProgress'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { useState, type ReactNode } from 'react'
import { AvailabilityChip } from '../../components/AvailabilityChip'
import { CopyCodeButton } from '../../components/CopyCodeButton'
import { ErrorAlert } from '../../components/ErrorAlert'
import { usePromptApi } from '../../context/promptApiContext'
import { multimodalSnippet } from '../../lib/codeSnippets'
import type { MediaSelection } from '../../hooks/useMediaSelection'
import { useMultimodalPrompt, type MediaKind } from './useMultimodalPrompt'

export interface MediaPromptPanelProps {
  kind: MediaKind
  title: string
  description: ReactNode
  defaultPrompt: string
  media: MediaSelection | null
  /** Media picker and preview. */
  children: ReactNode
}

export function MediaPromptPanel({
  kind,
  title,
  description,
  defaultPrompt,
  media,
  children,
}: MediaPromptPanelProps) {
  const { supported, modelReady } = usePromptApi()
  const multimodal = useMultimodalPrompt(kind)
  const [prompt, setPrompt] = useState(defaultPrompt)
  const { availability, checking } = multimodal.availability
  const canRun =
    supported &&
    modelReady &&
    availability !== 'unavailable' &&
    media !== null &&
    prompt.trim() !== '' &&
    !multimodal.running

  return (
    <Card component="section" aria-label={title}>
      <CardContent>
        <Stack spacing={2}>
          <Stack
            direction="row"
            spacing={1}
            sx={{
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              rowGap: 1,
            }}
          >
            <Typography variant="h2">{title}</Typography>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <AvailabilityChip
                supported={supported}
                availability={availability}
                checking={checking}
              />
              <CopyCodeButton
                getCode={() => multimodalSnippet({ kind, options: multimodal.options, prompt })}
              />
            </Stack>
          </Stack>
          <Typography variant="body2" color="text.secondary">
            {description}
          </Typography>

          {children}

          <TextField
            label="Prompt"
            multiline
            minRows={2}
            value={prompt}
            onChange={(event) => setPrompt(event.target.value)}
          />
          <Stack direction="row" spacing={1}>
            <Button
              variant="contained"
              disabled={!canRun}
              onClick={() => {
                if (media) void multimodal.execute(prompt, media.blob)
              }}
              startIcon={
                multimodal.running ? (
                  <CircularProgress size={16} color="inherit" />
                ) : (
                  <PlayArrowRounded />
                )
              }
            >
              {multimodal.running ? 'Running…' : `Ask about the ${kind}`}
            </Button>
            {multimodal.running && (
              <Button
                variant="outlined"
                color="error"
                startIcon={<StopRounded />}
                onClick={multimodal.stop}
              >
                Stop
              </Button>
            )}
          </Stack>

          {multimodal.error && <ErrorAlert error={multimodal.error} />}
          <Box
            aria-live="polite"
            aria-label={`${title} response`}
            role="region"
            sx={{
              minHeight: 64,
              p: 2,
              borderRadius: 1,
              bgcolor: 'action.hover',
              whiteSpace: 'pre-wrap',
            }}
          >
            <Typography
              variant="body2"
              color={multimodal.output ? 'text.primary' : 'text.secondary'}
            >
              {multimodal.output || 'The response appears here.'}
              {multimodal.stopped && ' (stopped)'}
            </Typography>
          </Box>
        </Stack>
      </CardContent>
    </Card>
  )
}
