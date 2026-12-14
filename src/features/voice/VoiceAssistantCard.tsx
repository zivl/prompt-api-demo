import FiberManualRecordRounded from '@mui/icons-material/FiberManualRecordRounded'
import SendRounded from '@mui/icons-material/SendRounded'
import StopRounded from '@mui/icons-material/StopRounded'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Card from '@mui/material/Card'
import CardContent from '@mui/material/CardContent'
import FormControl from '@mui/material/FormControl'
import FormControlLabel from '@mui/material/FormControlLabel'
import InputLabel from '@mui/material/InputLabel'
import MenuItem from '@mui/material/MenuItem'
import Select from '@mui/material/Select'
import Stack from '@mui/material/Stack'
import Switch from '@mui/material/Switch'
import Typography from '@mui/material/Typography'
import { useEffect, useMemo, useRef, useState } from 'react'
import { buildCoreOptions } from '../../api/promptApi'
import { AvailabilityChip } from '../../components/AvailabilityChip'
import { CopyCodeButton } from '../../components/CopyCodeButton'
import { ErrorAlert } from '../../components/ErrorAlert'
import { MessageBubble } from '../../components/MessageBubble'
import { usePromptApi } from '../../context/promptApiContext'
import { useAudioRecorder, type Recording } from '../../hooks/useAudioRecorder'
import { useAvailability } from '../../hooks/useAvailability'
import { useSpeechSynthesis } from '../../hooks/useSpeechSynthesis'
import { voiceAssistantSnippet } from '../../lib/codeSnippets'
import { splitCompleteSentences } from '../../lib/speech'
import { useVoiceConversation, VOICE_SYSTEM_PROMPT } from './useVoiceConversation'

const MAX_RECORDING_MS = 30_000

function seconds(ms: number): string {
  return `${Math.max(1, Math.round(ms / 1000))} s`
}

/**
 * Talk to the model: each recording becomes an audio prompt on one session,
 * and the streamed reply is read aloud sentence by sentence with the browser's
 * speech synthesis (not part of the Prompt API).
 */
export function VoiceAssistantCard() {
  const { supported, modelReady, config, samplingModeSupported } = usePromptApi()
  const options = useMemo(
    () => buildCoreOptions({ ...config, inputs: ['text', 'audio'] }, samplingModeSupported),
    [config, samplingModeSupported],
  )
  const { availability, checking } = useAvailability(options, supported)
  const conversation = useVoiceConversation(options)
  const recorder = useAudioRecorder()
  const speech = useSpeechSynthesis()
  const [readAloud, setReadAloud] = useState(speech.supported)
  const [voiceUri, setVoiceUri] = useState('')
  const spokenRef = useRef(0)
  const transcriptEndRef = useRef<HTMLDivElement>(null)

  const lang = config.language
  const voices = speech.voices.filter((voice) => voice.lang.toLowerCase().startsWith(lang))
  const voice = voices.find((candidate) => candidate.voiceURI === voiceUri) ?? null

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView?.({ block: 'nearest' })
  }, [conversation.turns.length, conversation.reply])

  const speakNewSentences = (textSoFar: string) => {
    if (!readAloud) return
    const { sentences, next } = splitCompleteSentences(textSoFar, spokenRef.current)
    spokenRef.current = next
    sentences.forEach((sentence) => speech.speak(sentence, { lang, voice }))
  }

  const sendRecording = async (recording: Recording) => {
    spokenRef.current = 0
    const result = await conversation.send(recording, speakNewSentences)
    if (readAloud && result?.status === 'done') {
      speech.speak(result.text.slice(spokenRef.current), { lang, voice })
    }
  }

  const record = () => {
    // Talking over the assistant interrupts it.
    speech.cancel()
    conversation.stopReply()
    void recorder.start((recording) => void sendRecording(recording), {
      maxDurationMs: MAX_RECORDING_MS,
    })
  }

  const stopReply = () => {
    conversation.stopReply()
    speech.cancel()
  }

  const end = () => {
    recorder.stop()
    speech.cancel()
    conversation.end()
  }

  const canStart =
    supported && modelReady && availability !== 'unavailable' && !conversation.starting
  const active = conversation.session !== null
  const recording = recorder.status === 'recording'

  return (
    <Card component="section" aria-label="Voice assistant">
      <CardContent>
        <Stack spacing={2}>
          <Stack
            direction="row"
            spacing={1}
            sx={{
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              rowGap: 1,
            }}
          >
            <Typography variant="h2">Voice assistant</Typography>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <AvailabilityChip
                supported={supported}
                availability={availability}
                checking={checking}
              />
              <CopyCodeButton
                getCode={() =>
                  voiceAssistantSnippet({ options, systemPrompt: VOICE_SYSTEM_PROMPT, lang })
                }
              />
            </Stack>
          </Stack>
          <Typography variant="body2" color="text.secondary">
            Each recording is sent as an audio part on the same session, so the assistant remembers
            earlier turns. Replies stream in and are spoken sentence by sentence with the browser’s
            speech synthesis.
          </Typography>

          <Stack
            direction="row"
            spacing={2}
            sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}
          >
            <FormControlLabel
              control={
                <Switch
                  checked={readAloud && speech.supported}
                  disabled={!speech.supported}
                  onChange={(event) => {
                    setReadAloud(event.target.checked)
                    if (!event.target.checked) speech.cancel()
                  }}
                />
              }
              label="Read replies aloud"
            />
            <FormControl
              size="small"
              sx={{ minWidth: 200 }}
              disabled={!readAloud || !speech.supported}
            >
              <InputLabel id="voice-select-label">Voice</InputLabel>
              <Select
                labelId="voice-select-label"
                label="Voice"
                value={voice ? voiceUri : ''}
                onChange={(event) => setVoiceUri(event.target.value)}
                displayEmpty
              >
                <MenuItem value="">Default voice</MenuItem>
                {voices.map((candidate) => (
                  <MenuItem key={candidate.voiceURI} value={candidate.voiceURI}>
                    {candidate.name}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Stack>
          {!speech.supported && (
            <Typography variant="body2" color="text.secondary">
              This browser has no speech synthesis, so replies are shown as text only.
            </Typography>
          )}

          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1 }}>
            {active ? (
              <Button variant="outlined" onClick={end}>
                End conversation
              </Button>
            ) : (
              <Button
                variant="contained"
                disabled={!canStart}
                onClick={() => void conversation.start()}
              >
                {conversation.starting ? 'Starting…' : 'Start conversation'}
              </Button>
            )}
            {active &&
              (recording ? (
                <Button
                  variant="contained"
                  color="error"
                  startIcon={<SendRounded />}
                  onClick={recorder.stop}
                >
                  Stop and send
                </Button>
              ) : (
                <Button
                  variant="contained"
                  startIcon={<FiberManualRecordRounded />}
                  disabled={!recorder.supported || recorder.status === 'requesting'}
                  onClick={record}
                >
                  Record a message
                </Button>
              ))}
            {(conversation.replying || speech.speaking) && (
              <Button color="error" startIcon={<StopRounded />} onClick={stopReply}>
                Stop reply
              </Button>
            )}
          </Stack>
          {recording && (
            <Typography variant="body2" role="status">
              Recording… {seconds(recorder.elapsedMs)} of {seconds(MAX_RECORDING_MS)}
            </Typography>
          )}
          {!recorder.supported && (
            <Typography variant="body2" color="text.secondary">
              Recording needs MediaRecorder and microphone access, which this browser does not
              offer.
            </Typography>
          )}
          {recorder.error && (
            <ErrorAlert error={{ kind: 'unknown', title: 'Microphone', message: recorder.error }} />
          )}
          {conversation.error && <ErrorAlert error={conversation.error} />}

          <Box
            role="log"
            aria-live="polite"
            aria-label="Voice conversation"
            sx={{
              display: 'flex',
              flexDirection: 'column',
              gap: 1.5,
              minHeight: 120,
              maxHeight: 420,
              overflowY: 'auto',
              p: 2,
              borderRadius: 1,
              bgcolor: 'action.hover',
            }}
          >
            {conversation.turns.length === 0 && !conversation.replying && (
              <Typography variant="body2" color="text.secondary">
                {active
                  ? 'Record a message to start talking.'
                  : 'Start a conversation, then record a message.'}
              </Typography>
            )}
            {conversation.turns.map((turn) =>
              turn.audio ? (
                <Stack
                  key={turn.id}
                  spacing={0.5}
                  sx={{ alignSelf: 'flex-end', alignItems: 'flex-end' }}
                >
                  <MessageBubble
                    role="user"
                    text={`Voice message, ${seconds(turn.audio.durationMs)}`}
                  />
                  <audio controls src={turn.audio.url} aria-label="Play your message" />
                </Stack>
              ) : (
                <MessageBubble
                  key={turn.id}
                  role={turn.role}
                  text={turn.text}
                  note={turn.stopped ? 'stopped' : undefined}
                />
              ),
            )}
            {conversation.replying && (
              <MessageBubble role="assistant" text={conversation.reply} streaming />
            )}
            <div ref={transcriptEndRef} />
          </Box>
        </Stack>
      </CardContent>
    </Card>
  )
}
