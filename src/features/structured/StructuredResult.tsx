import Alert from '@mui/material/Alert'
import AlertTitle from '@mui/material/AlertTitle'
import Grid from '@mui/material/Grid'
import Typography from '@mui/material/Typography'
import { CodeBlock } from '../../components/CodeBlock'
import { formatJson, type JsonParseResult } from '../../lib/jsonSchema'

export interface StructuredResultProps {
  raw: string
  parsed: JsonParseResult
}

/** Raw model output next to its JSON.parse result (or the parse error). */
export function StructuredResult({ raw, parsed }: StructuredResultProps) {
  return (
    <Grid container spacing={2}>
      <Grid size={{ xs: 12, md: 6 }}>
        <Typography variant="h3" sx={{ mb: 1 }}>
          Raw response
        </Typography>
        <CodeBlock code={raw} label="Raw response" maxHeight={320} />
      </Grid>
      <Grid size={{ xs: 12, md: 6 }}>
        <Typography variant="h3" sx={{ mb: 1 }}>
          Parsed with JSON.parse
        </Typography>
        {parsed.ok ? (
          <CodeBlock code={formatJson(parsed.value)} label="Parsed result" maxHeight={320} />
        ) : (
          <Alert severity="error">
            <AlertTitle>Response is not valid JSON</AlertTitle>
            {parsed.error}
          </Alert>
        )}
      </Grid>
    </Grid>
  )
}
