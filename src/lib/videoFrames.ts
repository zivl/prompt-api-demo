/**
 * Frame sampling for the video demos. The Prompt API has no video input type:
 * visual inputs are single frames (an HTMLVideoElement sends the frame at its
 * current position). To describe a whole clip we capture still frames and
 * send them as image parts.
 */

export interface CapturedFrame {
  /** Position in the clip, in seconds. */
  time: number
  blob: Blob
}

export interface CaptureOptions {
  signal?: AbortSignal
  /** Frames are scaled down to this width to keep prompts small. */
  maxWidth?: number
}

/** `count` evenly spaced timestamps, each in the middle of its slice of the clip. */
export function frameTimestamps(duration: number, count: number): number[] {
  if (!Number.isFinite(duration) || duration <= 0 || count < 1) return []
  return Array.from({ length: count }, (_, index) => (duration * (index + 0.5)) / count)
}

/** `m:ss` for a position in seconds. */
export function formatTimestamp(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds))
  const minutes = Math.floor(whole / 60)
  return `${minutes}:${String(whole % 60).padStart(2, '0')}`
}

function waitForEvent(target: HTMLMediaElement, type: string, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      target.removeEventListener(type, onEvent)
      target.removeEventListener('error', onError)
      signal?.removeEventListener('abort', onAbort)
    }
    const onEvent = () => {
      cleanup()
      resolve()
    }
    const onError = () => {
      cleanup()
      reject(new Error('This video could not be read. Try an MP4 or WebM file.'))
    }
    const onAbort = () => {
      cleanup()
      reject(new DOMException('Frame capture was cancelled.', 'AbortError'))
    }
    target.addEventListener(type, onEvent)
    target.addEventListener('error', onError)
    signal?.addEventListener('abort', onAbort)
  })
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Could not encode the frame.'))),
      'image/jpeg',
      0.85,
    )
  })
}

/**
 * Seeks a hidden copy of the video to each timestamp and captures a JPEG.
 * The visible player is left alone.
 */
export async function captureVideoFrames(
  source: Blob,
  count: number,
  { signal, maxWidth = 512 }: CaptureOptions = {},
): Promise<CapturedFrame[]> {
  const video = document.createElement('video')
  const url = URL.createObjectURL(source)
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'
  try {
    const loaded = waitForEvent(video, 'loadeddata', signal)
    video.src = url
    await loaded

    const scale = Math.min(1, maxWidth / (video.videoWidth || maxWidth))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round((video.videoWidth || maxWidth) * scale))
    canvas.height = Math.max(1, Math.round((video.videoHeight || maxWidth * 0.5625) * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('This browser cannot draw video frames to a canvas.')

    const frames: CapturedFrame[] = []
    for (const time of frameTimestamps(video.duration, count)) {
      const seeked = waitForEvent(video, 'seeked', signal)
      video.currentTime = time
      await seeked
      context.drawImage(video, 0, 0, canvas.width, canvas.height)
      frames.push({ time, blob: await canvasToBlob(canvas) })
    }
    return frames
  } finally {
    video.removeAttribute('src')
    video.load()
    URL.revokeObjectURL(url)
  }
}
