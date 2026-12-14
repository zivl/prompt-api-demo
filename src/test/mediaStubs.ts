/**
 * Stand-ins for browser media APIs that jsdom lacks: MediaRecorder,
 * getUserMedia, speech synthesis and the 2D canvas context. Call
 * `restoreMediaStubs()` in afterEach.
 */

export class FakeMediaRecorder {
  state: RecordingState = 'inactive'
  mimeType = 'audio/webm'
  ondataavailable: ((event: { data: Blob }) => void) | null = null
  onstop: (() => void) | null = null
  start() {
    this.state = 'recording'
  }
  stop() {
    this.state = 'inactive'
    this.ondataavailable?.({ data: new Blob(['audio-bytes'], { type: 'audio/webm' }) })
    this.onstop?.()
  }
}

export interface FakeTrack {
  stop: () => void
}

/** A MediaStream-shaped object whose tracks record `stop()` calls. */
export function fakeStream(stop: () => void = () => undefined) {
  const track: FakeTrack = { stop }
  return { getTracks: () => [track] }
}

export function stubGetUserMedia(getUserMedia: () => Promise<unknown>) {
  Object.defineProperty(navigator, 'mediaDevices', {
    value: { getUserMedia },
    configurable: true,
  })
}

export function stubMicrophone(getUserMedia: () => Promise<unknown>) {
  vi.stubGlobal('MediaRecorder', FakeMediaRecorder)
  stubGetUserMedia(getUserMedia)
}

class FakeUtterance {
  lang = ''
  voice: SpeechSynthesisVoice | null = null
  onend: (() => void) | null = null
  onerror: (() => void) | null = null
  readonly text: string
  constructor(text: string) {
    this.text = text
  }
}

/** Speech synthesis that records what it was asked to say. Utterances end on `finishAll()`. */
export function stubSpeechSynthesis(voices: Partial<SpeechSynthesisVoice>[] = []) {
  const queue: FakeUtterance[] = []
  const spoken: string[] = []
  const synth = {
    speak: vi.fn((utterance: FakeUtterance) => {
      spoken.push(utterance.text)
      queue.push(utterance)
    }),
    cancel: vi.fn(() => {
      queue.splice(0).forEach((utterance) => utterance.onend?.())
    }),
    getVoices: () => voices,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }
  vi.stubGlobal('SpeechSynthesisUtterance', FakeUtterance)
  vi.stubGlobal('speechSynthesis', synth)
  return {
    synth,
    spoken,
    finishAll: () => queue.splice(0).forEach((utterance) => utterance.onend?.()),
  }
}

/** A 2D context that accepts every drawing call the demos make. */
export function stubCanvasContext() {
  const context = {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    fillRect: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    rect: vi.fn(),
    arc: vi.fn(),
    stroke: vi.fn(),
    drawImage: vi.fn(),
  }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    context as unknown as CanvasRenderingContext2D,
  )
  return context
}

export function restoreMediaStubs() {
  vi.unstubAllGlobals()
  Reflect.deleteProperty(navigator, 'mediaDevices')
}
