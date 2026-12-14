import StraightenRounded from '@mui/icons-material/StraightenRounded'
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { ContextUsageBar } from '../../components/ContextUsageBar'
import { ErrorAlert } from '../../components/ErrorAlert'
import { MessageBubble } from '../../components/MessageBubble'
import { PromptComposer } from '../../components/PromptComposer'
import { supportsMeasureContextUsage } from '../../api/promptApi'
import { useContextUsage } from '../../hooks/useContextUsage'
import { formatTokens } from '../../lib/contextUsage'
import type { LabPane, PaneId, TurnSource } from './useSessionLab'

const SOURCE_NOTE: Record<TurnSource, string | undefined> = {
  initial: 'initialPrompts',
  append: 'append()',
  prompt: undefined,
  inherited: 'from the original',
}

export interface LabSessionPaneProps {
  title: string
  pane: LabPane
  onSend: (id: PaneId, text: string) => void
  onMeasure: (id: PaneId, text: string) => void
  onTriggerQuota: (id: PaneId) => void
  onOverflow: (id: PaneId) => void
}

export function LabSessionPane({
  title,
  pane,
  onSend,
  onMeasure,
  onTriggerQuota,
  onOverflow,
}: LabSessionPaneProps) {
  const usage = useContextUsage(pane.session, () => onOverflow(pane.id))
  const canMeasure = supportsMeasureContextUsage(pane.session)

  return (
    <Card component="section" aria-label={title} sx={{ height: '100%' }}>
      <CardContent>
        <Stack spacing={2}>
          <Typography variant="h2">{title}</Typography>
          <ContextUsageBar usage={usage} />

          <Box
            role="log"
            aria-live="polite"
            aria-label={`${title} transcript`}
            sx={{
              display: 'flex',
              flexDirection: 'column',
              gap: 1.5,
              maxHeight: 360,
              overflowY: 'auto',
            }}
          >
            {pane.turns.map((turn) => (
              <MessageBubble
                key={turn.id}
                role={turn.role}
                text={turn.text}
                note={[
                  SOURCE_NOTE[turn.source],
                  turn.measuredTokens !== undefined
                    ? `${formatTokens(turn.measuredTokens)} tokens`
                    : undefined,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              />
            ))}
          </Box>

          <PromptComposer
            label={`Message to ${title.toLowerCase()}`}
            busy={pane.busy}
            onSend={(text) => onSend(pane.id, text)}
            extraActions={(draft) => (
              <Button
                variant="outlined"
                startIcon={<StraightenRounded />}
                disabled={!canMeasure || pane.busy || draft.trim() === ''}
                onClick={() => onMeasure(pane.id, draft.trim())}
              >
                Measure
              </Button>
            )}
          />
          <Typography variant="body2" color="text.secondary" role="status">
            {!canMeasure
              ? 'measureContextUsage() is not available in this browser.'
              : pane.measurement
                ? `measureContextUsage("${pane.measurement.text.slice(0, 40)}") = ${formatTokens(pane.measurement.tokens)} tokens`
                : 'Measure a draft to see its token cost before sending. Send measures automatically.'}
          </Typography>

          {pane.error && <ErrorAlert error={pane.error} />}

          <div>
            <Button
              size="small"
              color="warning"
              startIcon={<WarningAmberRounded />}
              disabled={pane.busy}
              onClick={() => onTriggerQuota(pane.id)}
            >
              Send an oversized prompt (QuotaExceededError)
            </Button>
          </div>
        </Stack>
      </CardContent>
    </Card>
  )
}
