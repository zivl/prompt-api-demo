import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import List from '@mui/material/List'
import ListItem from '@mui/material/ListItem'
import ListItemText from '@mui/material/ListItemText'
import Typography from '@mui/material/Typography'
import type { OverflowRecord } from './useSessionLab'

const timeFormat = new Intl.DateTimeFormat(undefined, {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
})

export function OverflowLog({ records }: { records: OverflowRecord[] }) {
  return (
    <Card>
      <CardContent>
        <Typography variant="h2" sx={{ mb: 1 }}>
          contextoverflow events
        </Typography>
        <Typography variant="body2" color="text.secondary">
          Fired when a prompt does not fit: the oldest turns are dropped, but the system prompt is
          always kept.
        </Typography>
        {records.length === 0 ? (
          <Typography variant="body2" sx={{ mt: 1 }}>
            None yet.
          </Typography>
        ) : (
          <List dense aria-label="contextoverflow events">
            {records.map((record) => (
              <ListItem key={record.id} disableGutters>
                <ListItemText
                  primary={`${record.pane === 'original' ? 'Original' : 'Clone'} dropped older turns`}
                  secondary={timeFormat.format(record.timestamp)}
                />
              </ListItem>
            ))}
          </List>
        )}
      </CardContent>
    </Card>
  )
}
