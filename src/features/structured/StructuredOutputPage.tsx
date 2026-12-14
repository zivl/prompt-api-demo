import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded'
import StopRounded from '@mui/icons-material/StopRounded'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import CircularProgress from '@mui/material/CircularProgress'
import FormControlLabel from '@mui/material/FormControlLabel'
import FormHelperText from '@mui/material/FormHelperText'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { useMemo, useState } from 'react'
import { buildCoreOptions } from '../../api/promptApi'
import { CopyCodeButton } from '../../components/CopyCodeButton'
import { DemoNotice } from '../../components/DemoNotice'
import { ErrorAlert } from '../../components/ErrorAlert'
import { PageHeader } from '../../components/PageHeader'
import { usePromptApi } from '../../context/promptApiContext'
import { structuredSnippet } from '../../lib/codeSnippets'
import { formatJson, parseJsonSchema } from '../../lib/jsonSchema'
import { MONO_FONT_FAMILY } from '../../theme/theme'
import { DEFAULT_PRESET, PRESETS } from './presets'
import { StructuredResult } from './StructuredResult'
import { useStructuredPrompt } from './useStructuredPrompt'

export function StructuredOutputPage() {
  const { supported, modelReady, config, samplingModeSupported } = usePromptApi()
  const structured = useStructuredPrompt()
  const [presetId, setPresetId] = useState(DEFAULT_PRESET.id)
  const [prompt, setPrompt] = useState(DEFAULT_PRESET.prompt)
  const [schemaText, setSchemaText] = useState(formatJson(DEFAULT_PRESET.schema))
  const [omitSchema, setOmitSchema] = useState(false)

  // Structured output only needs text input, whatever the global modalities are.
  const options = useMemo(
    () => buildCoreOptions({ ...config, inputs: ['text'] }, samplingModeSupported),
    [config, samplingModeSupported],
  )
  const validation = parseJsonSchema(schemaText)
  const running = structured.state.status === 'running'
  const canRun = supported && modelReady && validation.ok && prompt.trim() !== '' && !running

  const selectPreset = (id: string) => {
    const preset = PRESETS.find((candidate) => candidate.id === id)
    if (!preset) return
    setPresetId(preset.id)
    setPrompt(preset.prompt)
    setSchemaText(formatJson(preset.schema))
    structured.reset()
  }

  const run = () => {
    if (!validation.ok) return
    void structured.execute({
      options,
      prompt,
      schema: validation.schema,
      omitResponseConstraintInput: omitSchema,
    })
  }

  const preset = PRESETS.find((candidate) => candidate.id === presetId)

  return (
    <>
      <PageHeader
        id="structured"
        title="Structured output"
        description="Constrain replies to a JSON Schema with responseConstraint. Each run uses a fresh session that is destroyed afterwards."
        actions={
          <CopyCodeButton
            getCode={() =>
              structuredSnippet({
                options,
                prompt,
                schemaText,
                omitResponseConstraintInput: omitSchema,
              })
            }
          />
        }
      />
      <DemoNotice />

      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Stack spacing={3}>
            <TextField
              select
              label="Preset"
              size="small"
              value={presetId}
              onChange={(event) => selectPreset(event.target.value)}
              helperText={preset?.description}
              sx={{ maxWidth: 360 }}
            >
              {PRESETS.map(({ id, label }) => (
                <MenuItem key={id} value={id}>
                  {label}
                </MenuItem>
              ))}
            </TextField>

            <TextField
              label="Prompt"
              multiline
              minRows={2}
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
            />

            <TextField
              label="JSON Schema (responseConstraint)"
              multiline
              minRows={8}
              maxRows={20}
              value={schemaText}
              onChange={(event) => setSchemaText(event.target.value)}
              error={!validation.ok}
              helperText={validation.ok ? 'Valid JSON Schema' : validation.error}
              slotProps={{
                htmlInput: {
                  spellCheck: false,
                  style: { fontFamily: MONO_FONT_FAMILY, fontSize: 13 },
                },
              }}
            />

            <div>
              <FormControlLabel
                control={
                  <Switch
                    checked={omitSchema}
                    onChange={(event) => setOmitSchema(event.target.checked)}
                  />
                }
                label="omitResponseConstraintInput"
              />
              <FormHelperText sx={{ mt: 0 }}>
                Leaves the schema out of the prompt text to save context. The docs recommend
                describing the expected format in the prompt when you turn this on.
              </FormHelperText>
            </div>

            <Stack direction="row" spacing={1}>
              <Button
                variant="contained"
                onClick={run}
                disabled={!canRun}
                startIcon={
                  running ? <CircularProgress size={16} color="inherit" /> : <PlayArrowRounded />
                }
              >
                {running ? 'Running…' : 'Run'}
              </Button>
              {running && (
                <Button
                  variant="outlined"
                  color="error"
                  startIcon={<StopRounded />}
                  onClick={structured.stop}
                >
                  Stop
                </Button>
              )}
            </Stack>
          </Stack>
        </CardContent>
      </Card>

      <section aria-label="Structured output result" aria-live="polite">
        {structured.state.status === 'done' && (
          <Card>
            <CardContent>
              <Typography variant="h2" sx={{ mb: 2 }}>
                Result
              </Typography>
              <StructuredResult raw={structured.state.raw} parsed={structured.state.parsed} />
            </CardContent>
          </Card>
        )}
        {structured.state.status === 'error' && <ErrorAlert error={structured.state.error} />}
        {structured.state.status === 'aborted' && <Alert severity="info">Stopped.</Alert>}
      </section>
    </>
  )
}
