import Grid from '@mui/material/Grid'
import Stack from '@mui/material/Stack'
import { CopyCodeButton } from '../../components/CopyCodeButton'
import { PageHeader } from '../../components/PageHeader'
import { usePromptApi } from '../../context/promptApiContext'
import { createSessionSnippet } from '../../lib/codeSnippets'
import { AvailabilityCard } from './AvailabilityCard'
import { ModelOptionsCard } from './ModelOptionsCard'
import { RequirementsCard } from './RequirementsCard'
import { SessionCard } from './SessionCard'

export function StatusPage() {
  const { supported, coreOptions, systemPrompt } = usePromptApi()

  return (
    <>
      <PageHeader
        id="status"
        title="Status & setup"
        description="Check whether the on-device model is available for your options, download it, and manage the main session."
        actions={<CopyCodeButton getCode={() => createSessionSnippet(coreOptions, systemPrompt)} />}
      />
      <Grid container spacing={3}>
        {!supported && (
          <Grid size={12}>
            <RequirementsCard supported={false} />
          </Grid>
        )}
        <Grid size={{ xs: 12, md: 6 }}>
          <Stack spacing={3}>
            <AvailabilityCard />
            <SessionCard />
          </Stack>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <ModelOptionsCard />
        </Grid>
        {supported && (
          <Grid size={12}>
            <RequirementsCard supported />
          </Grid>
        )}
      </Grid>
    </>
  )
}
