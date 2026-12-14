import ContentCopyRounded from '@mui/icons-material/ContentCopyRounded'
import DeleteOutlineRounded from '@mui/icons-material/DeleteOutlineRounded'
import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded'
import RestoreRounded from '@mui/icons-material/RestoreRounded'
import SaveOutlined from '@mui/icons-material/SaveOutlined'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Grid from '@mui/material/Grid'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useMemo } from 'react'
import { buildCoreOptions } from '../../api/promptApi'
import { CopyCodeButton } from '../../components/CopyCodeButton'
import { DemoNotice } from '../../components/DemoNotice'
import { PageHeader } from '../../components/PageHeader'
import { usePromptApi } from '../../context/promptApiContext'
import { sessionLabSnippet } from '../../lib/codeSnippets'
import { AppendContextForm } from './AppendContextForm'
import { LabSessionPane } from './LabSessionPane'
import { OverflowLog } from './OverflowLog'
import { useSessionLab } from './useSessionLab'

export function SessionLabPage() {
  const { supported, modelReady, config, samplingModeSupported, systemPrompt } = usePromptApi()
  const options = useMemo(
    () => buildCoreOptions({ ...config, inputs: ['text'] }, samplingModeSupported),
    [config, samplingModeSupported],
  )
  const lab = useSessionLab(options, systemPrompt)
  const { original, clone } = lab.panes
  const ready = supported && modelReady

  return (
    <>
      <PageHeader
        id="session-lab"
        title="Session lab"
        description="append(), clone(), measureContextUsage(), contextoverflow, QuotaExceededError, and saving a conversation to restore it through initialPrompts. Uses its own sessions, separate from the chat."
        actions={<CopyCodeButton getCode={() => sessionLabSnippet(options, systemPrompt)} />}
      />
      <DemoNotice />

      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Stack spacing={2}>
            <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1 }}>
              <Button
                variant="contained"
                startIcon={<PlayArrowRounded />}
                disabled={!ready || lab.working !== null}
                onClick={() => void lab.createOriginal()}
              >
                {original ? 'Recreate session' : 'Create session'}
              </Button>
              <Button
                variant="outlined"
                startIcon={<ContentCopyRounded />}
                disabled={!original || lab.working !== null}
                onClick={() => void lab.cloneOriginal()}
              >
                {clone ? 'Re-clone session' : 'Clone session'}
              </Button>
              <Button
                startIcon={<SaveOutlined />}
                disabled={!original}
                onClick={lab.save}
              >
                Save conversation
              </Button>
              <Button
                startIcon={<RestoreRounded />}
                disabled={!ready || lab.working !== null}
                onClick={() => void lab.restore()}
              >
                Restore saved
              </Button>
              <Button
                color="error"
                startIcon={<DeleteOutlineRounded />}
                disabled={!original}
                onClick={lab.destroyAll}
              >
                Destroy sessions
              </Button>
            </Stack>
            {lab.notice && (
              <Alert severity={lab.notice.severity} onClose={lab.dismissNotice}>
                {lab.notice.message}
              </Alert>
            )}
            <AppendContextForm
              hasClone={clone !== null}
              disabled={!original}
              onAppend={(target, role, text) => void lab.append(target, role, text)}
            />
          </Stack>
        </CardContent>
      </Card>

      <Grid container spacing={3} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, md: 6 }}>
          {original ? (
            <LabSessionPane
              title="Original session"
              pane={original}
              onSend={(id, text) => void lab.send(id, text)}
              onMeasure={(id, text) => void lab.measure(id, text)}
              onTriggerQuota={(id) => void lab.triggerQuotaError(id)}
              onOverflow={lab.recordOverflow}
            />
          ) : (
            <Typography color="text.secondary">
              Create a session to start. It uses the system prompt from the Chat page.
            </Typography>
          )}
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          {clone ? (
            <LabSessionPane
              title="Clone session"
              pane={clone}
              onSend={(id, text) => void lab.send(id, text)}
              onMeasure={(id, text) => void lab.measure(id, text)}
              onTriggerQuota={(id) => void lab.triggerQuotaError(id)}
              onOverflow={lab.recordOverflow}
            />
          ) : (
            original && (
              <Typography color="text.secondary">
                Clone the session to fork the conversation. The clone keeps the history so far, and
                then the two continue independently.
              </Typography>
            )
          )}
        </Grid>
      </Grid>

      <OverflowLog records={lab.overflows} />
    </>
  )
}
