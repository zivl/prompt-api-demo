import Grid from '@mui/material/Grid'
import { DemoNotice } from '../../components/DemoNotice'
import { PageHeader } from '../../components/PageHeader'
import { JsonExplainCard } from './JsonExplainCard'
import { SpellCheckCard } from './SpellCheckCard'

export function TextToolsPage() {
  return (
    <>
      <PageHeader
        id="text-tools"
        title="Text tools"
        description="Small, practical tasks on a short-lived session: a spell checker built on structured output, and a best-effort explainer for pasted JSON."
      />
      <DemoNotice />
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, lg: 6 }}>
          <SpellCheckCard />
        </Grid>
        <Grid size={{ xs: 12, lg: 6 }}>
          <JsonExplainCard />
        </Grid>
      </Grid>
    </>
  )
}
