import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { readSamplingMode } from '../../api/promptApi'
import { ContextUsageBar } from '../../components/ContextUsageBar'
import { usePromptApi } from '../../context/promptApiContext'

export function SessionCard() {
  const { session, usage, destroySession, samplingModeSupported } = usePromptApi()
  const samplingMode = readSamplingMode(session)

  return (
    <Card>
      <CardContent>
        <Typography variant="h2" sx={{ mb: 2 }}>
          Session
        </Typography>
        {session ? (
          <Stack spacing={2}>
            <ContextUsageBar usage={usage} />
            <Box
              component="dl"
              sx={{
                display: 'grid',
                gridTemplateColumns: 'auto 1fr',
                columnGap: 2,
                rowGap: 1,
                m: 0,
              }}
            >
              <Typography component="dt" variant="body2" color="text.secondary">
                samplingMode
              </Typography>
              <Typography component="dd" variant="body2" sx={{ m: 0 }}>
                {samplingMode ??
                  (samplingModeSupported ? 'not reported' : 'not exposed (needs the origin trial)')}
              </Typography>
            </Box>
            <div>
              <Button
                color="error"
                variant="outlined"
                startIcon={<DeleteOutlineRounded />}
                onClick={destroySession}
              >
                Destroy session
              </Button>
            </div>
          </Stack>
        ) : (
          <Typography variant="body2" color="text.secondary">
            No active session. Start one to see context usage and sampling mode.
          </Typography>
        )}
      </CardContent>
    </Card>
  )
}
