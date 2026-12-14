import RefreshRounded from '@mui/icons-material/RefreshRounded'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { AvailabilityChip } from '../../components/AvailabilityChip'
import { DownloadProgress } from '../../components/DownloadProgress'
import { ErrorAlert } from '../../components/ErrorAlert'
import { StartSessionButton } from '../../components/StartSessionButton'
import { usePromptApi } from '../../context/promptApiContext'
import { AVAILABILITY_META } from '../../lib/availability'

export function AvailabilityCard() {
  const api = usePromptApi()
  const description = api.availability
    ? AVAILABILITY_META[api.availability].description
    : api.supported
      ? 'Checking LanguageModel.availability() for the current options…'
      : 'The Prompt API is missing, so availability cannot be checked.'

  return (
    <Card>
      <CardContent>
        <Typography variant="h2" sx={{ mb: 2 }}>
          Model availability
        </Typography>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 1 }}>
          <AvailabilityChip
            supported={api.supported}
            availability={api.availability}
            checking={api.checkingAvailability}
          />
          <Button
            size="small"
            startIcon={<RefreshRounded />}
            onClick={api.refreshAvailability}
            disabled={!api.supported || api.checkingAvailability}
          >
            Re-check
          </Button>
        </Stack>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {description}
        </Typography>
        <StartSessionButton />
        <DownloadProgress creating={api.creating} progress={api.downloadProgress} />
        {api.availabilityError && <ErrorAlert error={api.availabilityError} sx={{ mt: 2 }} />}
      </CardContent>
    </Card>
  )
}
