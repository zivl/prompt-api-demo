import FiberManualRecordRounded from '@mui/icons-material/FiberManualRecordRounded'
import StopRounded from '@mui/icons-material/StopRounded'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import Grid from '@mui/material/Grid'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { useState } from 'react'
import { DemoNotice } from '../../components/DemoNotice'
import { FileDropzone } from '../../components/FileDropzone'
import { PageHeader } from '../../components/PageHeader'
import { usePromptApi } from '../../context/promptApiContext'
import { useMediaSelection } from '../../hooks/useMediaSelection'
import { MediaPromptPanel } from './MediaPromptPanel'
import { useAudioRecorder } from './useAudioRecorder'

function ImagePanel({ disabled }: { disabled: boolean }) {
  const [image, selectImage] = useMediaSelection()
  const [fileError, setFileError] = useState<string | null>(null)

  const onFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setFileError(`"${file.name}" is not an image. Choose a PNG, JPEG, WebP or GIF file.`)
      return
    }
    setFileError(null)
    selectImage(file, file.name)
  }

  return (
    <MediaPromptPanel
      kind="image"
      title="Image"
      description="The image is sent as a Blob in a typed content part: { type: 'image', value: file }."
      defaultPrompt="Describe this image."
      media={image}
    >
      <FileDropzone
        accept="image/*"
        buttonLabel="Choose image"
        inputLabel="Image file"
        hint="Drop an image here, or"
        disabled={disabled}
        onFile={onFile}
      />
      {fileError && <Alert severity="warning">{fileError}</Alert>}
      {image && (
        <Box
          component="img"
          src={image.url}
          alt={`Preview of ${image.name}`}
          sx={{
            maxWidth: '100%',
            maxHeight: 280,
            objectFit: 'contain',
            borderRadius: 1,
            alignSelf: 'center',
          }}
        />
      )}
    </MediaPromptPanel>
  )
}

function AudioPanel({ disabled }: { disabled: boolean }) {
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
    <MediaPromptPanel
      kind="audio"
      title="Audio"
      description="Audio is sent as a Blob ({ type: 'audio', value: blob }). ArrayBuffer and AudioBuffer also work."
      defaultPrompt="Transcribe this audio, then summarize it in one sentence."
      media={audio}
    >
      <Alert severity="info">
        Audio input requires a GPU with more than 4 GB of VRAM. On CPU-only devices availability()
        reports “unavailable” for audio.
      </Alert>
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
                void recorder.start((blob) => selectAudio(blob, 'microphone recording'))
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
    </MediaPromptPanel>
  )
}

export function MultimodalPage() {
  const { supported } = usePromptApi()

  return (
    <>
      <PageHeader
        id="multimodal"
        title="Multimodal"
        description="Prompt with an image or audio clip alongside text. Each panel checks availability() with expectedInputs that include its media type."
      />
      <DemoNotice />
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, lg: 6 }}>
          <ImagePanel disabled={!supported} />
        </Grid>
        <Grid size={{ xs: 12, lg: 6 }}>
          <AudioPanel disabled={!supported} />
        </Grid>
      </Grid>
    </>
  )
}
