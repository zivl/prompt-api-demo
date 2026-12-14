import ContentCopyRounded from '@mui/icons-material/ContentCopyRounded'
import DoneAllRounded from '@mui/icons-material/DoneAllRounded'
import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded'
import StopRounded from '@mui/icons-material/StopRounded'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import CircularProgress from '@mui/material/CircularProgress'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemText from '@mui/material/ListItemText'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { useMemo, useState } from 'react'
import { buildCoreOptions, LANGUAGES } from '../../api/promptApi'
import { CopyCodeButton } from '../../components/CopyCodeButton'
import { ErrorAlert } from '../../components/ErrorAlert'
import { usePromptApi } from '../../context/promptApiContext'
import { copyText } from '../../lib/clipboard'
import { structuredSnippet } from '../../lib/codeSnippets'
import { formatJson } from '../../lib/jsonSchema'
import { diffWords } from '../../lib/wordDiff'
import { useStructuredPrompt } from '../structured/useStructuredPrompt'
import {
  buildSpellCheckPrompt,
  MAX_SPELLCHECK_CHARS,
  SPELLCHECK_SAMPLE,
  SPELLCHECK_SCHEMA,
  toSpellCheckResult,
} from './spellCheck'

function DiffView({ before, after }: { before: string; after: string }) {
  const segments = useMemo(() => diffWords(before, after), [before, after])
  return (
    <Box
      aria-label="Corrected text with changes"
      role="region"
      sx={{
        p: 2,
        borderRadius: 1,
        bgcolor: 'action.hover',
        whiteSpace: 'pre-wrap',
        lineHeight: 1.8,
      }}
    >
      {segments.map((segment, index) => {
        if (segment.type === 'same') return <span key={index}>{segment.text}</span>
        const removed = segment.type === 'removed'
        return (
          <Box
            key={index}
            component={removed ? 'del' : 'ins'}
            title={removed ? 'Removed' : 'Added'}
            sx={{
              px: 0.25,
              borderRadius: 0.5,
              textDecorationThickness: 2,
              color: removed ? 'error.main' : 'success.main',
              bgcolor: removed ? 'transparent' : 'action.selected',
              textDecoration: removed ? 'line-through' : 'none',
            }}
          >
            {segment.text}
          </Box>
        )
      })}
    </Box>
  )
}

/**
 * Spell checking with structured output: responseConstraint makes the model
 * return the corrected text and a list of corrections as JSON.
 */
export function SpellCheckCard() {
  const { supported, modelReady, config, samplingModeSupported } = usePromptApi()
  const options = useMemo(
    () => buildCoreOptions({ ...config, inputs: ['text'] }, samplingModeSupported),
    [config, samplingModeSupported],
  )
  const languageLabel =
    LANGUAGES.find((language) => language.code === config.language)?.label ?? 'English'
  const { state, execute, stop } = useStructuredPrompt()
  const [text, setText] = useState(SPELLCHECK_SAMPLE)
  const [checkedText, setCheckedText] = useState('')
  const [copied, setCopied] = useState(false)

  const tooLong = text.length > MAX_SPELLCHECK_CHARS
  const running = state.status === 'running'
  const canRun = supported && modelReady && text.trim() !== '' && !tooLong && !running

  const check = () => {
    setCheckedText(text)
    setCopied(false)
    void execute({
      options,
      prompt: buildSpellCheckPrompt(text, languageLabel),
      schema: SPELLCHECK_SCHEMA,
      omitResponseConstraintInput: false,
    })
  }

  const result =
    state.status === 'done' && state.parsed.ok ? toSpellCheckResult(state.parsed.value) : null
  const unchanged = result !== null && result.corrected.trim() === checkedText.trim()

  return (
    <Card component="section" aria-label="Spell checker" sx={{ height: '100%' }}>
      <CardContent>
        <Stack spacing={2}>
          <Stack
            direction="row"
            sx={{ justifyContent: 'space-between', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}
          >
            <Typography variant="h2">Spell checker</Typography>
            <CopyCodeButton
              getCode={() =>
                structuredSnippet({
                  options,
                  prompt: buildSpellCheckPrompt(text, languageLabel),
                  schemaText: formatJson(SPELLCHECK_SCHEMA),
                  omitResponseConstraintInput: false,
                })
              }
            />
          </Stack>
          <Typography variant="body2" color="text.secondary">
            A JSON Schema in responseConstraint makes the model return the corrected text plus a
            list of corrections, which the page turns into a word-by-word diff. The text language
            follows the output language on Status &amp; setup ({languageLabel}).
          </Typography>
          <TextField
            label="Text to check"
            multiline
            minRows={4}
            value={text}
            onChange={(event) => setText(event.target.value)}
            error={tooLong}
            helperText={
              tooLong
                ? `Too long: ${text.length.toLocaleString()} of ${MAX_SPELLCHECK_CHARS.toLocaleString()} characters.`
                : `${text.length.toLocaleString()} / ${MAX_SPELLCHECK_CHARS.toLocaleString()} characters`
            }
          />
          <Stack direction="row" spacing={1}>
            <Button
              variant="contained"
              disabled={!canRun}
              onClick={check}
              startIcon={
                running ? <CircularProgress size={16} color="inherit" /> : <PlayArrowRounded />
              }
            >
              {running ? 'Checking…' : 'Check spelling'}
            </Button>
            {running && (
              <Button variant="outlined" color="error" startIcon={<StopRounded />} onClick={stop}>
                Stop
              </Button>
            )}
          </Stack>

          {state.status === 'error' && <ErrorAlert error={state.error} />}
          {state.status === 'aborted' && <Alert severity="info">Stopped.</Alert>}
          {state.status === 'done' && !result && (
            <Alert severity="warning">
              The response did not have the expected shape.
              <Box component="pre" sx={{ m: 0, mt: 1, whiteSpace: 'pre-wrap' }}>
                {state.raw}
              </Box>
            </Alert>
          )}
          {result && unchanged && <Alert severity="success">No spelling mistakes found.</Alert>}
          {result && !unchanged && (
            <Stack spacing={1.5}>
              <DiffView before={checkedText} after={result.corrected} />
              <Stack direction="row" spacing={1}>
                <Button
                  size="small"
                  startIcon={<DoneAllRounded />}
                  onClick={() => setText(result.corrected)}
                  disabled={text === result.corrected}
                >
                  Apply corrections
                </Button>
                <Button
                  size="small"
                  startIcon={<ContentCopyRounded />}
                  onClick={() => void copyText(result.corrected).then(setCopied)}
                >
                  {copied ? 'Copied' : 'Copy corrected text'}
                </Button>
              </Stack>
              {result.corrections.length > 0 && (
                <List dense aria-label="Corrections" disablePadding>
                  {result.corrections.map((correction, index) => (
                    <ListItem key={index} disableGutters>
                      <ListItemText
                        primary={`${correction.original} → ${correction.suggestion}`}
                        secondary={correction.reason}
                      />
                    </ListItem>
                  ))}
                </List>
              )}
            </Stack>
          )}
        </Stack>
      </CardContent>
    </Card>
  )
}
