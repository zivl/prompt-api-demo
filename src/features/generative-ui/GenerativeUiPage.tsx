import AutoAwesomeRounded from '@mui/icons-material/AutoAwesomeRounded'
import ContentCopyRounded from '@mui/icons-material/ContentCopyRounded'
import StopRounded from '@mui/icons-material/StopRounded'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import CircularProgress from '@mui/material/CircularProgress'
import Grid from '@mui/material/Grid'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import { useColorScheme } from '@mui/material/styles'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { useMemo, useState } from 'react'
import { buildCoreOptions } from '../../api/promptApi'
import { isAbortError, mapPromptApiError, type PromptApiErrorInfo } from '../../api/errors'
import { CopyCodeButton } from '../../components/CopyCodeButton'
import { DemoNotice } from '../../components/DemoNotice'
import { ErrorAlert } from '../../components/ErrorAlert'
import { FileDropzone } from '../../components/FileDropzone'
import { PageHeader } from '../../components/PageHeader'
import { usePromptApi } from '../../context/promptApiContext'
import { useEphemeralSession } from '../../hooks/useEphemeralSession'
import { usePromptStream } from '../../hooks/usePromptStream'
import { useThrottledValue } from '../../hooks/useThrottledValue'
import { copyText } from '../../lib/clipboard'
import { generativeUiSnippet } from '../../lib/codeSnippets'
import { MONO_FONT_FAMILY } from '../../theme/theme'
import {
  buildGenerationPrompt,
  DATA_SAMPLES,
  extractHtml,
  GENERATIVE_UI_SYSTEM_PROMPT,
  prepareData,
  PREVIEW_CSP,
  previewDocument,
  sampleText,
  STYLE_PRESETS,
} from './generativeUi'

/** How often the live preview re-renders while HTML streams in. */
const PREVIEW_INTERVAL_MS = 400
const MAX_FILE_BYTES = 256 * 1024

const firstSample = DATA_SAMPLES[0]
const DEFAULT_DATA = firstSample ? sampleText(firstSample) : '{}'

type View = 'preview' | 'html'

function DataInputCard({
  text,
  onText,
  disabled,
}: {
  text: string
  onText: (text: string) => void
  disabled: boolean
}) {
  const [fileError, setFileError] = useState<string | null>(null)
  const prepared = useMemo(() => prepareData(text), [text])

  const onFile = (file: File) => {
    if (file.size > MAX_FILE_BYTES) {
      setFileError(`"${file.name}" is larger than 256 KB.`)
      return
    }
    file.text().then(
      (content) => {
        setFileError(null)
        onText(content)
      },
      () => setFileError(`"${file.name}" could not be read.`),
    )
  }

  return (
    <Stack spacing={2}>
      <FileDropzone
        accept="application/json,.json"
        buttonLabel="Choose JSON file"
        inputLabel="JSON data file"
        hint="Drop a .json file here, or"
        disabled={disabled}
        onFile={onFile}
      />
      {fileError && <Alert severity="warning">{fileError}</Alert>}
      <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1, alignItems: 'center' }}>
        <Typography variant="body2" color="text.secondary">
          Samples:
        </Typography>
        {DATA_SAMPLES.map((sample) => (
          <Button
            key={sample.id}
            size="small"
            variant="outlined"
            onClick={() => onText(sampleText(sample))}
          >
            {sample.label}
          </Button>
        ))}
      </Stack>
      <TextField
        label="JSON data"
        multiline
        minRows={10}
        maxRows={22}
        value={text}
        onChange={(event) => onText(event.target.value)}
        error={!prepared.ok && prepared.reason !== 'empty'}
        helperText={
          prepared.ok
            ? `Valid JSON, ${prepared.minified.length.toLocaleString()} characters minified.`
            : prepared.message
        }
        slotProps={{
          htmlInput: { spellCheck: false, style: { fontFamily: MONO_FONT_FAMILY, fontSize: 13 } },
        }}
      />
    </Stack>
  )
}

export function GenerativeUiPage() {
  const { supported, modelReady, config, samplingModeSupported } = usePromptApi()
  const { mode, systemMode } = useColorScheme()
  const colorScheme = (mode === 'system' ? systemMode : mode) ?? 'light'
  const options = useMemo(
    () => buildCoreOptions({ ...config, inputs: ['text'] }, samplingModeSupported),
    [config, samplingModeSupported],
  )

  const [text, setText] = useState(DEFAULT_DATA)
  const [styleId, setStyleId] = useState(STYLE_PRESETS[0]?.id ?? 'auto')
  const [extra, setExtra] = useState('')
  const [view, setView] = useState<View>('preview')
  const [copied, setCopied] = useState(false)
  const prepared = useMemo(() => prepareData(text), [text])
  const styleHint = STYLE_PRESETS.find((preset) => preset.id === styleId)?.hint ?? ''

  const stream = usePromptStream()
  const { start, stop: stopStream, reset } = stream
  const { run, abortAll } = useEphemeralSession()
  const [running, setRunning] = useState(false)
  const [createError, setCreateError] = useState<PromptApiErrorInfo | null>(null)

  const prompt = prepared.ok ? buildGenerationPrompt(prepared.minified, styleHint, extra) : ''

  const generate = async () => {
    if (!prompt) return
    setCreateError(null)
    setCopied(false)
    reset()
    setRunning(true)
    try {
      await run(
        {
          ...options,
          initialPrompts: [{ role: 'system', content: GENERATIVE_UI_SYSTEM_PROMPT }],
        },
        (session) => start(session, prompt),
      )
    } catch (error) {
      if (!isAbortError(error)) setCreateError(mapPromptApiError(error))
    } finally {
      setRunning(false)
    }
  }

  const stop = () => {
    stopStream()
    abortAll()
  }

  const html = extractHtml(stream.text)
  // Re-rendering the iframe on every chunk would flicker; refresh a few times a second.
  const previewHtml = useThrottledValue(html, PREVIEW_INTERVAL_MS)
  const srcDoc = useMemo(
    () => previewDocument(previewHtml, colorScheme),
    [previewHtml, colorScheme],
  )
  const error = createError ?? (stream.status === 'error' ? stream.error : null)
  const canRun = supported && modelReady && prepared.ok && !running
  const finishedWithoutHtml = stream.status === 'done' && !html

  return (
    <>
      <PageHeader
        id="generative-ui"
        title="Generative UI"
        description="Give the model any JSON and it designs an HTML/CSS card for it on the fly, with no predefined components: a flight booking becomes a boarding pass, a party becomes an invitation."
      />
      <DemoNotice />
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, lg: 5 }}>
          <Card component="section" aria-label="Data" sx={{ height: '100%' }}>
            <CardContent>
              <Stack spacing={2}>
                <Stack
                  direction="row"
                  sx={{ justifyContent: 'space-between', alignItems: 'center', gap: 1 }}
                >
                  <Typography variant="h2">Data</Typography>
                  <CopyCodeButton
                    getCode={() =>
                      generativeUiSnippet({
                        options,
                        systemPrompt: GENERATIVE_UI_SYSTEM_PROMPT,
                        prompt: prompt || buildGenerationPrompt('{}', styleHint, extra),
                        csp: PREVIEW_CSP,
                      })
                    }
                  />
                </Stack>
                <DataInputCard text={text} onText={setText} disabled={!supported} />
                <TextField
                  select
                  label="Visual style"
                  value={styleId}
                  onChange={(event) => setStyleId(event.target.value)}
                  size="small"
                >
                  {STYLE_PRESETS.map((preset) => (
                    <MenuItem key={preset.id} value={preset.id}>
                      {preset.label}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  label="Extra instructions (optional)"
                  placeholder="e.g. Show the price large, use Spanish labels"
                  value={extra}
                  onChange={(event) => setExtra(event.target.value)}
                  size="small"
                />
                <Stack direction="row" spacing={1}>
                  <Button
                    variant="contained"
                    disabled={!canRun}
                    onClick={() => void generate()}
                    startIcon={
                      running ? (
                        <CircularProgress size={16} color="inherit" />
                      ) : (
                        <AutoAwesomeRounded />
                      )
                    }
                  >
                    {running ? 'Generating…' : 'Generate UI'}
                  </Button>
                  {running && (
                    <Button
                      variant="outlined"
                      color="error"
                      startIcon={<StopRounded />}
                      onClick={stop}
                    >
                      Stop
                    </Button>
                  )}
                </Stack>
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, lg: 7 }}>
          <Card component="section" aria-label="Generated UI" sx={{ height: '100%' }}>
            <CardContent>
              <Stack spacing={2}>
                <Stack
                  direction="row"
                  sx={{
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: 1,
                  }}
                >
                  <Typography variant="h2">Generated UI</Typography>
                  <Button
                    size="small"
                    startIcon={<ContentCopyRounded />}
                    disabled={!html || running}
                    onClick={() => void copyText(html).then(setCopied)}
                  >
                    {copied ? 'Copied' : 'Copy HTML'}
                  </Button>
                </Stack>
                <Typography variant="body2" color="text.secondary">
                  The HTML is written by the model, so it is shown in a sandboxed iframe: no
                  scripts, forms or same-origin access, and a Content Security Policy that blocks
                  every network request. Results vary from run to run; generate again for another
                  design.
                </Typography>
                {error && <ErrorAlert error={error} />}
                {finishedWithoutHtml && (
                  <Alert severity="warning">
                    The model replied without HTML. Try again, or pick a visual style.
                  </Alert>
                )}
                <Tabs
                  value={view}
                  onChange={(_, next: View) => setView(next)}
                  aria-label="Generated output view"
                >
                  <Tab
                    value="preview"
                    label="Preview"
                    id="gen-tab-preview"
                    aria-controls="gen-panel"
                  />
                  <Tab value="html" label="HTML" id="gen-tab-html" aria-controls="gen-panel" />
                </Tabs>
                <Box
                  id="gen-panel"
                  role="tabpanel"
                  aria-labelledby={`gen-tab-${view}`}
                  aria-busy={running}
                >
                  {view === 'preview' ? (
                    previewHtml ? (
                      <Box
                        component="iframe"
                        title="Generated preview"
                        sandbox=""
                        srcDoc={srcDoc}
                        sx={{
                          display: 'block',
                          width: '100%',
                          height: 560,
                          border: 1,
                          borderColor: 'divider',
                          borderRadius: 1,
                          bgcolor: 'background.default',
                        }}
                      />
                    ) : (
                      <Box
                        sx={{
                          height: 560,
                          display: 'grid',
                          placeItems: 'center',
                          border: 1,
                          borderColor: 'divider',
                          borderStyle: 'dashed',
                          borderRadius: 1,
                          color: 'text.secondary',
                        }}
                      >
                        <Typography variant="body2">
                          {running
                            ? 'Waiting for the first HTML…'
                            : 'The generated card appears here.'}
                        </Typography>
                      </Box>
                    )
                  ) : (
                    <Box
                      component="pre"
                      aria-label="Generated HTML"
                      sx={{
                        m: 0,
                        p: 2,
                        height: 560,
                        overflow: 'auto',
                        borderRadius: 1,
                        bgcolor: 'action.hover',
                        fontFamily: MONO_FONT_FAMILY,
                        fontSize: 12.5,
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-word',
                      }}
                    >
                      {html || 'No HTML yet.'}
                    </Box>
                  )}
                </Box>
                {stream.status === 'aborted' && (
                  <Typography variant="body2" color="text.secondary">
                    Stopped. The preview shows what was generated so far.
                  </Typography>
                )}
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </>
  )
}
