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
import { useMediaPrompt, type MediaKind } from './useMediaPrompt'

export interface MediaDemoCardProps {
  title: string
  description: ReactNode
  /** Media types added to expectedInputs. Pass a stable array. */
  kinds: readonly MediaKind[]
  defaultPrompt: string
  actionLabel: string
  /**
   * Builds the media parts sent after the text prompt, or null while media is
   * missing. Called on click, so element inputs (video, canvas) send what is
   * on screen at that moment.
   */
  buildParts: (() => LanguageModelMessageContent[]) | null
  /** Plain JavaScript equivalent for the "Copy equivalent code" dialog. */
  snippet: (input: { options: LanguageModelCoreOptions; prompt: string }) => string
  /** Media picker and preview. */
  children: ReactNode
}

/** One demo card: media input, prompt, run/stop, availability for its inputs and streamed output. */
export function MediaDemoCard({
  title,
  description,
  kinds,
  defaultPrompt,
  actionLabel,
  buildParts,
  snippet,
  children,
}: MediaDemoCardProps) {
  const { supported, modelReady } = usePromptApi()
  const media = useMediaPrompt(kinds)
  const [prompt, setPrompt] = useState(defaultPrompt)
  const { availability, checking } = media.availability
  const canRun =
    supported &&
    modelReady &&
    availability !== 'unavailable' &&
    buildParts !== null &&
    prompt.trim() !== '' &&
    !media.running

  const run = () => {
    if (!buildParts) return
    void media.execute([{ type: 'text', value: prompt }, ...buildParts()])
  }

  return (
    <Card component="section" aria-label={title} sx={{ height: '100%' }}>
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
              <CopyCodeButton getCode={() => snippet({ options: media.options, prompt })} />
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
              onClick={run}
              startIcon={
                media.running ? (
                  <CircularProgress size={16} color="inherit" />
                ) : (
                  <PlayArrowRounded />
                )
              }
            >
              {media.running ? 'Running…' : actionLabel}
            </Button>
            {media.running && (
              <Button
                variant="outlined"
                color="error"
                startIcon={<StopRounded />}
                onClick={media.stop}
              >
                Stop
              </Button>
            )}
          </Stack>

          {media.error && <ErrorAlert error={media.error} />}
          <Box
            role="region"
            aria-live="polite"
            aria-label={`${title} response`}
            sx={{
              minHeight: 64,
              p: 2,
              borderRadius: 1,
              bgcolor: 'action.hover',
              whiteSpace: 'pre-wrap',
            }}
          >
            <Typography variant="body2" color={media.output ? 'text.primary' : 'text.secondary'}>
              {media.output || 'The response appears here.'}
              {media.stopped && ' (stopped)'}
            </Typography>
          </Box>
        </Stack>
      </CardContent>
    </Card>
  )
}
