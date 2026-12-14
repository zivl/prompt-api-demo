import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded'
import Accordion from '@mui/material/Accordion'
import AccordionDetails from '@mui/material/AccordionDetails'
import AccordionSummary from '@mui/material/AccordionSummary'
import Button from '@mui/material/Button'
import Chip, { type ChipProps } from '@mui/material/Chip'
import Stack from '@mui/material/Stack'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableContainer from '@mui/material/TableContainer'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import type { ApiLogEntry, ApiLogOutcome } from '../api/apiLog'
import { useApiLogEntries } from '../context/apiLogContext'
import { MONO_FONT_FAMILY } from '../theme/theme'

const OUTCOME_COLOR: Record<ApiLogOutcome, ChipProps['color']> = {
  pending: 'default',
  success: 'success',
  error: 'error',
  aborted: 'warning',
  event: 'info',
}

const timeFormat = new Intl.DateTimeFormat(undefined, {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
})

function ApiLogRow({ entry }: { entry: ApiLogEntry }) {
  return (
    <TableRow>
      <TableCell sx={{ whiteSpace: 'nowrap' }}>{timeFormat.format(entry.timestamp)}</TableCell>
      <TableCell sx={{ fontFamily: MONO_FONT_FAMILY, whiteSpace: 'nowrap' }}>
        {entry.name}
      </TableCell>
      <TableCell sx={{ fontFamily: MONO_FONT_FAMILY, wordBreak: 'break-word' }}>
        {entry.summary || '—'}
      </TableCell>
      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
        {entry.durationMs === null ? '—' : `${Math.round(entry.durationMs)} ms`}
      </TableCell>
      <TableCell>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Chip size="small" label={entry.outcome} color={OUTCOME_COLOR[entry.outcome]} />
          {entry.detail && <Typography variant="body2">{entry.detail}</Typography>}
        </Stack>
      </TableCell>
    </TableRow>
  )
}

/** Collapsible list of every Prompt API call and event, newest first. */
export function ApiLogPanel() {
  const { entries, clear } = useApiLogEntries()

  return (
    <Accordion variant="outlined" disableGutters sx={{ mt: 4 }}>
      <AccordionSummary
        expandIcon={<ExpandMoreRounded />}
        aria-controls="api-log-content"
        id="api-log-header"
      >
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Typography component="span" sx={{ fontWeight: 500 }}>
            API &amp; event log
          </Typography>
          <Chip size="small" label={entries.length} aria-label={`${entries.length} entries`} />
        </Stack>
      </AccordionSummary>
      <AccordionDetails id="api-log-content">
        <Stack
          direction="row"
          spacing={2}
          sx={{ mb: 1, justifyContent: 'space-between', alignItems: 'center' }}
        >
          <Typography variant="body2" color="text.secondary">
            Every Prompt API call this page makes: what was called, a summary of the options, how
            long it took and how it ended.
          </Typography>
          <Button size="small" onClick={clear} disabled={entries.length === 0}>
            Clear log
          </Button>
        </Stack>
        {entries.length === 0 ? (
          <Typography variant="body2">No calls yet.</Typography>
        ) : (
          <TableContainer sx={{ maxHeight: 360 }}>
            <Table size="small" stickyHeader aria-label="Prompt API calls">
              <TableHead>
                <TableRow>
                  <TableCell>Time</TableCell>
                  <TableCell>Call</TableCell>
                  <TableCell>Options</TableCell>
                  <TableCell align="right">Duration</TableCell>
                  <TableCell>Outcome</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {entries.map((entry) => (
                  <ApiLogRow key={entry.id} entry={entry} />
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </AccordionDetails>
    </Accordion>
  )
}
