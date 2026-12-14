import MenuItem from '@mui/material/MenuItem'
import TextField from '@mui/material/TextField'
import Tooltip from '@mui/material/Tooltip'
import { isSamplingMode, SAMPLING_MODES } from '../api/promptApi'
import { usePromptApi } from '../context/promptApiContext'

const BROWSER_DEFAULT = 'browser-default'

export const SAMPLING_UNSUPPORTED_MESSAGE =
  'samplingMode needs the Sampling Parameters origin trial on the web. temperature and topK are for Chrome Extensions only.'

/** Feature-detected samplingMode picker. Disabled with an explanation when unsupported. */
export function SamplingModeSelect() {
  const { supported, samplingModeSupported, config, updateConfig } = usePromptApi()
  const disabled = !supported || !samplingModeSupported

  const select = (
    <TextField
      select
      size="small"
      label="Sampling mode"
      value={config.samplingMode ?? BROWSER_DEFAULT}
      disabled={disabled}
      onChange={(event) => {
        const { value } = event.target
        updateConfig({ samplingMode: isSamplingMode(value) ? value : null })
      }}
      helperText={
        disabled
          ? 'Not available: needs the Sampling Parameters origin trial'
          : 'Changing it starts a new session'
      }
      sx={{ minWidth: 240 }}
    >
      <MenuItem value={BROWSER_DEFAULT}>Browser default</MenuItem>
      {SAMPLING_MODES.map((mode) => (
        <MenuItem key={mode} value={mode}>
          {mode === 'balanced' ? 'balanced (typical default)' : mode}
        </MenuItem>
      ))}
    </TextField>
  )

  if (!disabled) return select
  // Disabled controls do not fire pointer events, so the tooltip wraps a span.
  return (
    <Tooltip title={SAMPLING_UNSUPPORTED_MESSAGE}>
      <span>{select}</span>
    </Tooltip>
  )
}
