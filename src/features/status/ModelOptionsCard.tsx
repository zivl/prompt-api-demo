import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Checkbox from '@mui/material/Checkbox'
import FormControl from '@mui/material/FormControl'
import FormControlLabel from '@mui/material/FormControlLabel'
import FormGroup from '@mui/material/FormGroup'
import FormHelperText from '@mui/material/FormHelperText'
import FormLabel from '@mui/material/FormLabel'
import MenuItem from '@mui/material/MenuItem'
import Stack from '@mui/material/Stack'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { INPUT_TYPES, isLanguageCode, LANGUAGES } from '../../api/promptApi'
import { CodeBlock } from '../../components/CodeBlock'
import { SamplingModeSelect } from '../../components/SamplingModeSelect'
import { usePromptApi } from '../../context/promptApiContext'

/** expectedInputs / expectedOutputs configuration. Each change re-runs availability(). */
export function ModelOptionsCard() {
  const { supported, config, updateConfig, coreOptions } = usePromptApi()

  const toggleInput = (type: LanguageModelMessageType, checked: boolean) => {
    const inputs = checked
      ? INPUT_TYPES.filter((t) => t === type || config.inputs.includes(t))
      : config.inputs.filter((t) => t !== type)
    updateConfig({ inputs })
  }

  return (
    <Card>
      <CardContent>
        <Typography variant="h2" sx={{ mb: 2 }}>
          Session options
        </Typography>
        <Stack spacing={3}>
          <FormControl component="fieldset" disabled={!supported}>
            <FormLabel component="legend">Expected inputs</FormLabel>
            <FormGroup row>
              {INPUT_TYPES.map((type) => (
                <FormControlLabel
                  key={type}
                  label={type}
                  control={
                    <Checkbox
                      checked={type === 'text' || config.inputs.includes(type)}
                      disabled={type === 'text'}
                      onChange={(event) => toggleInput(type, event.target.checked)}
                    />
                  }
                />
              ))}
            </FormGroup>
            <FormHelperText>
              Text is always on because every demo sends text. Output is text only.
            </FormHelperText>
          </FormControl>

          <TextField
            select
            size="small"
            label="Language (inputs and output)"
            value={config.language}
            disabled={!supported}
            onChange={(event) => {
              const { value } = event.target
              if (isLanguageCode(value)) updateConfig({ language: value })
            }}
            helperText="Gemini Nano supports en, ja, es, de and fr"
            sx={{ maxWidth: 320 }}
          >
            {LANGUAGES.map(({ code, label }) => (
              <MenuItem key={code} value={code}>
                {label} ({code})
              </MenuItem>
            ))}
          </TextField>

          <SamplingModeSelect />

          <div>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              Options passed to availability() and create(). Changing them re-checks availability
              and ends the current session.
            </Typography>
            <CodeBlock code={JSON.stringify(coreOptions, null, 2)} label="Current options" />
          </div>
        </Stack>
      </CardContent>
    </Card>
  )
}
