import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Button from '@mui/material/Button'
import FormControl from '@mui/material/FormControl'
import Grid from '@mui/material/Grid'
import InputLabel from '@mui/material/InputLabel'
import MenuItem from '@mui/material/MenuItem'
import Select from '@mui/material/Select'
import Stack from '@mui/material/Stack'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import { useCallback, useState } from 'react'
import { DemoNotice } from '../../components/DemoNotice'
import { FileDropzone } from '../../components/FileDropzone'
import { PageHeader } from '../../components/PageHeader'
import { usePromptApi } from '../../context/promptApiContext'
import { useCamera } from '../../hooks/useCamera'
import { useMediaSelection } from '../../hooks/useMediaSelection'
import { mediaPromptSnippet } from '../../lib/codeSnippets'
import { formatTimestamp } from '../../lib/videoFrames'
import { MediaDemoCard } from '../multimodal/MediaDemoCard'
import { IMAGE_INPUT } from '../multimodal/useMediaPrompt'
import { useFrameCapture } from './useFrameCapture'

const FRAME_COUNTS = [4, 6, 8] as const

function VideoFileInput({
  label,
  disabled,
  onSelect,
}: {
  label: string
  disabled: boolean
  onSelect: (file: File) => void
}) {
  const [fileError, setFileError] = useState<string | null>(null)
  return (
    <>
      <FileDropzone
        accept="video/*"
        buttonLabel="Choose video"
        inputLabel={label}
        hint="Drop a video here, or"
        disabled={disabled}
        onFile={(file) => {
          if (!file.type.startsWith('video/')) {
            setFileError(`"${file.name}" is not a video. Choose an MP4 or WebM file.`)
            return
          }
          setFileError(null)
          onSelect(file)
        }}
      />
      {fileError && <Alert severity="warning">{fileError}</Alert>}
    </>
  )
}

type FrameSource = 'file' | 'camera'

function CurrentFrameCard({ disabled }: { disabled: boolean }) {
  const [source, setSource] = useState<FrameSource>('file')
  const [video, selectVideo] = useMediaSelection()
  const camera = useCamera()
  // A callback ref in state: the card reads the element while rendering.
  const [element, setElement] = useState<HTMLVideoElement | null>(null)
  const [frameReady, setFrameReady] = useState(false)

  const cameraStream = camera.stream
  const attachVideo = useCallback(
    (node: HTMLVideoElement | null) => {
      if (node && source === 'camera') node.srcObject = cameraStream
      setElement(node)
    },
    [source, cameraStream],
  )

  const changeSource = (next: FrameSource | null) => {
    if (!next || next === source) return
    if (next === 'file') camera.stop()
    setFrameReady(false)
    setSource(next)
  }

  const hasSource = source === 'file' ? video !== null : camera.stream !== null
  const buildParts =
    hasSource && frameReady && element
      ? (): LanguageModelMessageContent[] => {
          // Hold the frame the user sees; a camera keeps streaming.
          if (source === 'file') element.pause()
          return [{ type: 'image', value: element }]
        }
      : null

  return (
    <MediaDemoCard
      title="Ask about the current frame"
      description="An HTMLVideoElement is a valid image value: the model sees the frame at the current playback position. Pause or scrub to choose it."
      kinds={IMAGE_INPUT}
      defaultPrompt="Describe what is happening in this frame."
      actionLabel="Ask about this frame"
      buildParts={buildParts}
      snippet={({ options, prompt }) =>
        mediaPromptSnippet({
          options,
          prompt,
          setup:
            source === 'file'
              ? "const video = document.querySelector('video');\nvideo.pause(); // the current frame is sent"
              : "const video = document.querySelector('video');\nvideo.srcObject = await navigator.mediaDevices.getUserMedia({ video: true });\nawait video.play();",
          parts: ["{ type: 'image', value: video }"],
        })
      }
    >
      <ToggleButtonGroup
        exclusive
        size="small"
        value={source}
        onChange={(_, next: FrameSource | null) => changeSource(next)}
        aria-label="Video source"
        disabled={disabled}
      >
        <ToggleButton value="file">Video file</ToggleButton>
        <ToggleButton value="camera">Camera</ToggleButton>
      </ToggleButtonGroup>

      {source === 'file' ? (
        <VideoFileInput
          label="Video file"
          disabled={disabled}
          onSelect={(file) => {
            setFrameReady(false)
            selectVideo(file, file.name)
          }}
        />
      ) : (
        <Stack spacing={1}>
          <Stack direction="row" spacing={1}>
            {camera.status === 'on' ? (
              <Button variant="outlined" onClick={camera.stop}>
                Stop camera
              </Button>
            ) : (
              <Button
                variant="outlined"
                disabled={disabled || !camera.supported || camera.status === 'starting'}
                onClick={() => void camera.start()}
              >
                Start camera
              </Button>
            )}
          </Stack>
          {!camera.supported && (
            <Typography variant="body2" color="text.secondary">
              This browser does not offer camera access (getUserMedia).
            </Typography>
          )}
          {camera.error && <Alert severity="warning">{camera.error}</Alert>}
        </Stack>
      )}

      {hasSource && (
        <Box
          component="video"
          ref={attachVideo}
          key={source}
          src={source === 'file' ? video?.url : undefined}
          controls={source === 'file'}
          autoPlay={source === 'camera'}
          muted
          playsInline
          aria-label={source === 'file' ? `Preview of ${video?.name ?? 'video'}` : 'Camera preview'}
          onLoadedData={() => setFrameReady(true)}
          sx={{ width: '100%', maxHeight: 320, borderRadius: 1, bgcolor: 'common.black' }}
        />
      )}
    </MediaDemoCard>
  )
}

function FrameStrip({ frames }: { frames: { time: number; url: string }[] }) {
  return (
    <Box
      component="ol"
      aria-label="Sampled frames"
      sx={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(96px, 1fr))',
        gap: 1,
        listStyle: 'none',
        p: 0,
        m: 0,
      }}
    >
      {frames.map((frame) => (
        <Box component="li" key={frame.url}>
          <Box
            component="img"
            src={frame.url}
            alt={`Frame at ${formatTimestamp(frame.time)}`}
            sx={{ width: '100%', borderRadius: 0.5, display: 'block' }}
          />
          <Typography variant="caption" color="text.secondary">
            {formatTimestamp(frame.time)}
          </Typography>
        </Box>
      ))}
    </Box>
  )
}

function ClipSummaryCard({ disabled }: { disabled: boolean }) {
  const [video, selectVideo] = useMediaSelection()
  const [count, setCount] = useState<number>(FRAME_COUNTS[1])
  const capture = useFrameCapture()

  const select = (file: File) => {
    selectVideo(file, file.name)
    void capture.capture(file, count)
  }
  const changeCount = (next: number) => {
    setCount(next)
    if (video) void capture.capture(video.blob, next)
  }

  const { frames } = capture
  const buildParts =
    frames.length > 0 && !capture.capturing
      ? () =>
          frames.flatMap<LanguageModelMessageContent>((frame) => [
            { type: 'text', value: `Frame at ${formatTimestamp(frame.time)}:` },
            { type: 'image', value: frame.blob },
          ])
      : null

  return (
    <MediaDemoCard
      title="Summarize a clip"
      description="There is no video input type. To cover a whole clip, the demo samples evenly spaced frames to JPEG and sends them in order, each labelled with its timestamp."
      kinds={IMAGE_INPUT}
      defaultPrompt="These are frames from one video clip, in order. Summarize what happens in the clip."
      actionLabel="Summarize the clip"
      buildParts={buildParts}
      snippet={({ options, prompt }) =>
        mediaPromptSnippet({
          options,
          prompt,
          setup: `// Seek a <video> to ${count} evenly spaced times, draw each frame to a
// canvas and keep it as a Blob: frames = [{ time, blob }, ...]
const frameParts = frames.flatMap(({ time, blob }) => [
  { type: 'text', value: \`Frame at \${time.toFixed(1)}s:\` },
  { type: 'image', value: blob },
]);`,
          parts: ['...frameParts'],
        })
      }
    >
      <VideoFileInput label="Clip file" disabled={disabled} onSelect={select} />
      <FormControl size="small" sx={{ maxWidth: 200 }}>
        <InputLabel id="frame-count-label">Frames to sample</InputLabel>
        <Select
          labelId="frame-count-label"
          label="Frames to sample"
          value={count}
          disabled={disabled || capture.capturing}
          onChange={(event) => changeCount(Number(event.target.value))}
        >
          {FRAME_COUNTS.map((value) => (
            <MenuItem key={value} value={value}>
              {value} frames
            </MenuItem>
          ))}
        </Select>
      </FormControl>
      {video && (
        <Box
          component="video"
          src={video.url}
          controls
          muted
          aria-label={`Preview of ${video.name}`}
          sx={{ width: '100%', maxHeight: 240, borderRadius: 1, bgcolor: 'common.black' }}
        />
      )}
      {capture.capturing && (
        <Typography variant="body2" role="status">
          Sampling frames…
        </Typography>
      )}
      {capture.error && <Alert severity="warning">{capture.error}</Alert>}
      {frames.length > 0 && <FrameStrip frames={frames} />}
    </MediaDemoCard>
  )
}

export function VideoPage() {
  const { supported } = usePromptApi()
  return (
    <>
      <PageHeader
        id="video"
        title="Video"
        description="The Prompt API takes still images, not video streams. These demos send a video element's current frame, or a set of sampled frames, as image inputs."
      />
      <DemoNotice />
      <Grid container spacing={3}>
        <Grid size={{ xs: 12, lg: 6 }}>
          <CurrentFrameCard disabled={!supported} />
        </Grid>
        <Grid size={{ xs: 12, lg: 6 }}>
          <ClipSummaryCard disabled={!supported} />
        </Grid>
      </Grid>
    </>
  )
}
