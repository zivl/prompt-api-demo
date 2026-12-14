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
import { useCallback, useMemo, useState } from 'react'
import { buildCoreOptions } from '../../api/promptApi'
import { isAbortError, mapPromptApiError, type PromptApiErrorInfo } from '../../api/errors'
import { CopyCodeButton } from '../../components/CopyCodeButton'
import { ErrorAlert } from '../../components/ErrorAlert'
import { usePromptApi } from '../../context/promptApiContext'
import { useEphemeralSession } from '../../hooks/useEphemeralSession'
import { usePromptStream } from '../../hooks/usePromptStream'
import { oneShotStreamSnippet } from '../../lib/codeSnippets'
import { MONO_FONT_FAMILY } from '../../theme/theme'
import {
  buildJsonExplainPrompt,
  JSON_EXPLAIN_SYSTEM_PROMPT,
  JSON_SAMPLES,
  MAX_JSON_CHARS,
  prepareJson,
} from './jsonExplain'

const DEFAULT_SAMPLE = JSON_SAMPLES[0]?.text ?? '{}'

/** Paste JSON, get a best-effort explanation of what it is, streamed. */
export function JsonExplainCard() {
  const { supported, modelReady, config, samplingModeSupported } = usePromptApi()
  const options = useMemo(
    () => buildCoreOptions({ ...config, inputs: ['text'] }, samplingModeSupported),
    [config, samplingModeSupported],
  )
  const [text, setText] = useState(DEFAULT_SAMPLE)
  const prepared = useMemo(() => prepareJson(text), [text])
  const stream = usePromptStream()
  const { start, stop: stopStream, reset } = stream
  const { run, abortAll } = useEphemeralSession()
  const [running, setRunning] = useState(false)
  const [createError, setCreateError] = useState<PromptApiErrorInfo | null>(null)

  const explain = useCallback(async () => {
    setCreateError(null)
    reset()
    setRunning(true)
    try {
      await run(
        { ...options, initialPrompts: [{ role: 'system', content: JSON_EXPLAIN_SYSTEM_PROMPT }] },
        (session) => start(session, buildJsonExplainPrompt(prepared)),
      )
    } catch (error) {
      if (!isAbortError(error)) setCreateError(mapPromptApiError(error))
    } finally {
      setRunning(false)
    }
  }, [options, prepared, run, start, reset])

  const stop = () => {
    stopStream()
    abortAll()
  }

  const error = createError ?? (stream.status === 'error' ? stream.error : null)
  const canRun = supported && modelReady && text.trim() !== '' && !running

  const validity = prepared.valid
    ? `Valid JSON: ${prepared.summary}.`
    : `Not valid JSON (${prepared.error}). The model will still make a best guess.`
  const truncation = prepared.truncated
    ? ` Only the first ${MAX_JSON_CHARS.toLocaleString()} characters will be sent.`
    : ''

  return (
    <Card component="section" aria-label="What is this JSON?" sx={{ height: '100%' }}>
      <CardContent>
        <Stack spacing={2}>
          <Stack
            direction="row"
            sx={{ justifyContent: 'space-between', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}
          >
            <Typography variant="h2">What is this JSON?</Typography>
            <CopyCodeButton
              getCode={() =>
                oneShotStreamSnippet({
                  options,
                  systemPrompt: JSON_EXPLAIN_SYSTEM_PROMPT,
                  prompt: buildJsonExplainPrompt(prepared),
                })
              }
            />
          </Stack>
          <Typography variant="body2" color="text.secondary">
            Paste any JSON and the model makes a best guess at what it is and explains the key
            fields. Valid JSON is minified before sending to save context; invalid JSON is sent as
            is.
          </Typography>
          <Stack
            direction="row"
            spacing={1}
            sx={{ flexWrap: 'wrap', rowGap: 1, alignItems: 'center' }}
          >
            <Typography variant="body2" color="text.secondary">
              Samples:
            </Typography>
            {JSON_SAMPLES.map((sample) => (
              <Button
                key={sample.id}
                size="small"
                variant="outlined"
                onClick={() => setText(sample.text)}
              >
                {sample.label}
              </Button>
            ))}
          </Stack>
          <TextField
            label="JSON"
            multiline
            minRows={8}
            maxRows={18}
            value={text}
            onChange={(event) => setText(event.target.value)}
            helperText={text.trim() ? validity + truncation : 'Paste some JSON.'}
            slotProps={{
              htmlInput: {
                spellCheck: false,
                style: { fontFamily: MONO_FONT_FAMILY, fontSize: 13 },
              },
            }}
          />
          <Stack direction="row" spacing={1}>
            <Button
              variant="contained"
              disabled={!canRun}
              onClick={() => void explain()}
              startIcon={
                running ? <CircularProgress size={16} color="inherit" /> : <PlayArrowRounded />
              }
            >
              {running ? 'Explaining…' : 'Explain this JSON'}
            </Button>
            {running && (
              <Button variant="outlined" color="error" startIcon={<StopRounded />} onClick={stop}>
                Stop
              </Button>
            )}
          </Stack>
          {error && <ErrorAlert error={error} />}
          <Box
            role="region"
            aria-live="polite"
            aria-label="Explanation"
            sx={{
              minHeight: 64,
              p: 2,
              borderRadius: 1,
              bgcolor: 'action.hover',
              whiteSpace: 'pre-wrap',
            }}
          >
            <Typography variant="body2" color={stream.text ? 'text.primary' : 'text.secondary'}>
              {stream.text || 'The explanation appears here.'}
              {stream.status === 'aborted' && ' (stopped)'}
            </Typography>
          </Box>
        </Stack>
      </CardContent>
    </Card>
  )
}
