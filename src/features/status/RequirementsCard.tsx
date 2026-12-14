import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined'
import Alert from '@mui/material/Alert'
import AlertTitle from '@mui/material/AlertTitle'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import { copyText } from '../../lib/clipboard'
import { MONO_FONT_FAMILY } from '../../theme/theme'

export const ON_DEVICE_INTERNALS_URL = 'chrome://on-device-internals'

const REQUIREMENTS = [
  'Chrome on desktop: Windows 10 or 11, macOS 13 (Ventura) or later, Linux, or ChromeOS on Chromebook Plus. The web API ships in Chrome 148; extensions have had it since Chrome 138.',
  'At least 22 GB of free storage on the volume that holds your Chrome profile.',
  'A GPU with more than 4 GB of VRAM, or a CPU with 16 GB of RAM and 4 or more cores. Audio input needs a GPU.',
  'An unmetered connection for the first model download.',
  'A top-level window or same-origin iframe. The API is not available in Web Workers.',
]

function RequirementsList() {
  const [copied, setCopied] = useState<boolean | null>(null)

  return (
    <>
      <Box component="ul" sx={{ pl: 3, my: 1 }}>
        {REQUIREMENTS.map((item) => (
          <li key={item}>
            <Typography variant="body2">{item}</Typography>
          </li>
        ))}
      </Box>
      <Typography variant="body2" sx={{ mt: 2 }}>
        Check the model state and download progress in Chrome. Chrome blocks links to internal
        pages, so copy this address into the address bar:
      </Typography>
      <Stack direction="row" spacing={1} sx={{ mt: 1, alignItems: 'center', flexWrap: 'wrap' }}>
        <Box
          component="code"
          sx={{
            fontFamily: MONO_FONT_FAMILY,
            px: 1,
            py: 0.5,
            borderRadius: 1,
            bgcolor: 'action.hover',
          }}
        >
          {ON_DEVICE_INTERNALS_URL}
        </Box>
        <Button
          size="small"
          startIcon={<ContentCopyOutlined />}
          onClick={async () => setCopied(await copyText(ON_DEVICE_INTERNALS_URL))}
        >
          Copy address
        </Button>
        <Typography variant="body2" role="status">
          {copied === true ? 'Copied' : copied === false ? 'Copy failed; select it manually' : ''}
        </Typography>
      </Stack>
    </>
  )
}

/** Requirements as an error-level alert when the API is missing, otherwise as a reference card. */
export function RequirementsCard({ supported }: { supported: boolean }) {
  if (!supported) {
    return (
      <Alert severity="error" variant="outlined">
        <AlertTitle>This browser does not expose the Prompt API</AlertTitle>
        <Typography variant="body2">
          <code>&apos;LanguageModel&apos; in self</code> is false, so every demo is disabled. You
          need:
        </Typography>
        <RequirementsList />
      </Alert>
    )
  }
  return (
    <Card>
      <CardContent>
        <Typography variant="h2" sx={{ mb: 1 }}>
          Requirements
        </Typography>
        <RequirementsList />
      </CardContent>
    </Card>
  )
}
