import FiberManualRecordRounded from '@mui/icons-material/FiberManualRecordRounded'
import StopRounded from '@mui/icons-material/StopRounded'
import Alert from '@mui/material/Alert'
import Button from '@mui/material/Button'
import Grid from '@mui/material/Grid'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import { DemoNotice } from '../../components/DemoNotice'
import { FileDropzone } from '../../components/FileDropzone'
import { PageHeader } from '../../components/PageHeader'
import { usePromptApi } from '../../context/promptApiContext'
import { useAudioRecorder } from '../../hooks/useAudioRecorder'
import { useMediaSelection } from '../../hooks/useMediaSelection'
import { multimodalSnippet } from '../../lib/codeSnippets'
import { MediaDemoCard } from '../multimodal/MediaDemoCard'
import { AUDIO_INPUT } from '../multimodal/useMediaPrompt'
import { VoiceAssistantCard } from './VoiceAssistantCard'

function TranscribeCard({ disabled }: { disabled: boolean }) {
  const [audio, selectAudio] = useMediaSelection()
  const recorder = useAudioRecorder()
  const [fileError, setFileError] = useState<string | null>(null)

  const onFile = (file: File) => {
    if (!file.type.startsWith('audio/')) {
      setFileError(`"${file.name}" is not an audio file.`)
      return
    }
    setFileError(null)
    selectAudio(file, file.name)
  }

  return (
    <MediaDemoCard
      title="Transcribe audio"
      description="Audio is sent as a Blob ({ type: 'audio', value: blob }). ArrayBuffer and AudioBuffer also work."
      kinds={AUDIO_INPUT}
      defaultPrompt="Transcribe this audio, then summarize it in one sentence."
      actionLabel="Ask about the audio"
      buildParts={audio ? () => [{ type: 'audio', value: audio.blob }] : null}
      snippet={({ options, prompt }) => multimodalSnippet({ kind: 'audio', options, prompt })}
    >
      <FileDropzone
        accept="audio/*"
        buttonLabel="Choose audio file"
        inputLabel="Audio file"
        hint="Drop an audio file here, or"
        disabled={disabled}
        onFile={onFile}
      >
        <Stack direction="row" spacing={1} sx={{ justifyContent: 'center', mt: 1.5 }}>
          {recorder.status === 'recording' ? (
            <Button
              color="error"
              variant="contained"
              startIcon={<StopRounded />}
              onClick={recorder.stop}
            >
              Stop recording
            </Button>
          ) : (
            <Button
              variant="text"
              startIcon={<FiberManualRecordRounded color="error" />}
              disabled={disabled || !recorder.supported || recorder.status === 'requesting'}
              onClick={() =>
                void recorder.start((recording) =>
                  selectAudio(recording.blob, 'microphone recording'),
                )
              }
            >
              Record from microphone
            </Button>
          )}
        </Stack>
        {!recorder.supported && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            Recording needs MediaRecorder and microphone access, which this browser does not offer.
          </Typography>
        )}
        {recorder.status === 'recording' && (
          <Typography variant="body2" role="status" sx={{ mt: 1 }}>
            Recording…
          </Typography>
        )}
      </FileDropzone>
      {(fileError ?? recorder.error) && (
        <Alert severity="warning">{fileError ?? recorder.error}</Alert>
      )}
      {audio && (
        <audio
          controls
          src={audio.url}
          aria-label={`Preview of ${audio.name}`}
          style={{ width: '100%' }}
        />
      )}
    </MediaDemoCard>
  )
}

export function VoicePage() {
  const { supported, config } = usePromptApi()
  return (
    <>
      <PageHeader
        id="voice"
        title="Voice"
        description="Prompt with speech. Both demos use expectedInputs that include audio, and check availability() with those options."
      />
      <DemoNotice />
      <Alert severity="info" sx={{ mb: 3 }}>
        Audio input requires a GPU with more than 4 GB of VRAM. On CPU-only devices availability()
        reports “unavailable” for audio. Reading replies aloud uses the browser’s speechSynthesis,
        which is separate from the Prompt API.
      </Alert>
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, lg: 7 }}>
          {/* A new model configuration starts a fresh conversation (and destroys the old session). */}
          <VoiceAssistantCard key={JSON.stringify(config)} />
        </Grid>
        <Grid size={{ xs: 12, lg: 5 }}>
          <TranscribeCard disabled={!supported} />
        </Grid>
      </Grid>
    </>
  )
}
