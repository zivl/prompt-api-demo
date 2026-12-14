import RestartAltRounded from '@mui/icons-material/RestartAltRounded'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import Divider from '@mui/material/Divider'
import FormControlLabel from '@mui/material/FormControlLabel'
import Grid from '@mui/material/Grid'
import Paper from '@mui/material/Paper'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import { ContextUsageBar } from '../../components/ContextUsageBar'
import { CopyCodeButton } from '../../components/CopyCodeButton'
import { DemoNotice } from '../../components/DemoNotice'
import { ErrorAlert } from '../../components/ErrorAlert'
import { PageHeader } from '../../components/PageHeader'
import { PromptComposer } from '../../components/PromptComposer'
import { SamplingModeSelect } from '../../components/SamplingModeSelect'
import { StartSessionButton } from '../../components/StartSessionButton'
import { usePromptApi } from '../../context/promptApiContext'
import { chatSnippet } from '../../lib/codeSnippets'
import { ChatMessageList } from './ChatMessageList'
import { SystemPromptEditor } from './SystemPromptEditor'
import { useChat } from './useChat'

export const DEFAULT_PREFILL = 'Here are three key points:\n1.'

export function ChatPage() {
  const api = usePromptApi()
  const chat = useChat(api.session)
  const [prefillEnabled, setPrefillEnabled] = useState(false)
  const [prefill, setPrefill] = useState(DEFAULT_PREFILL)
  const activePrefill = prefillEnabled && prefill ? prefill : null

  return (
    <>
      <PageHeader
        id="chat"
        title="Chat"
        description="Multi-turn chat with promptStreaming(). Chunks render as they arrive; Stop aborts through an AbortController."
        actions={
          <CopyCodeButton
            getCode={() =>
              chatSnippet({
                options: api.coreOptions,
                systemPrompt: api.systemPrompt,
                prefill: activePrefill,
              })
            }
          />
        }
      />
      <DemoNotice />
      {api.supported && api.modelReady && !api.session && (
        <Alert severity="info" sx={{ mb: 3 }} action={<StartSessionButton size="small" />}>
          No active session. Start one to chat. The system prompt is applied through initialPrompts.
        </Alert>
      )}

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 8 }}>
          <Paper variant="outlined">
            <Stack
              direction="row"
              sx={{ px: 2, py: 1, alignItems: 'center', justifyContent: 'space-between' }}
            >
              <Typography variant="h2">Conversation</Typography>
              <Button
                size="small"
                startIcon={<RestartAltRounded />}
                disabled={!api.session || chat.isStreaming || api.creating}
                onClick={() => void api.startSession()}
              >
                New chat
              </Button>
            </Stack>
            <Divider />
            <ChatMessageList messages={chat.messages} streamingText={chat.streamingText} />
            <Divider />
            <Box sx={{ p: 2 }}>
              {chat.error && <ErrorAlert error={chat.error} sx={{ mb: 2 }} />}
              <PromptComposer
                disabled={!api.session}
                busy={chat.isStreaming}
                onSend={(text) => void chat.send(text, activePrefill)}
                onStop={chat.stop}
              />
            </Box>
          </Paper>
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}>
          <Card>
            <CardContent>
              <Stack spacing={3}>
                <Typography variant="h2">Settings</Typography>
                <SystemPromptEditor />
                <div>
                  <FormControlLabel
                    control={
                      <Switch
                        checked={prefillEnabled}
                        onChange={(event) => setPrefillEnabled(event.target.checked)}
                      />
                    }
                    label="Prefill the reply"
                  />
                  <TextField
                    label="Prefill text"
                    size="small"
                    multiline
                    value={prefill}
                    disabled={!prefillEnabled}
                    onChange={(event) => setPrefill(event.target.value)}
                    helperText="Sent as a trailing assistant message with prefix: true. The model continues from it."
                    sx={{ mt: 1 }}
                  />
                </div>
                <SamplingModeSelect />
                {api.session && <ContextUsageBar usage={api.usage} />}
              </Stack>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </>
  )
}
