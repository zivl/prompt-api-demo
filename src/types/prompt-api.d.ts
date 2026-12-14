/**
 * Ambient types for Chrome's built-in Prompt API (`LanguageModel`).
 *
 * TypeScript's DOM lib does not ship these yet. Members are limited to what
 * https://developer.chrome.com/docs/ai/prompt-api documents; everything is
 * feature-detected at runtime in `src/api/promptApi.ts` because the API
 * changes between Chrome versions.
 */
export {}

declare global {
  type LanguageModelAvailability = 'unavailable' | 'downloadable' | 'downloading' | 'available'

  type LanguageModelMessageRole = 'system' | 'user' | 'assistant'

  type LanguageModelMessageType = 'text' | 'image' | 'audio'

  type LanguageModelSamplingMode =
    | 'most-predictable'
    | 'predictable'
    | 'slightly-predictable'
    | 'balanced'
    | 'slightly-creative'
    | 'creative'
    | 'most-creative'

  type LanguageModelImageInput =
    | HTMLImageElement
    | SVGImageElement
    | HTMLVideoElement
    | HTMLCanvasElement
    | ImageBitmap
    | OffscreenCanvas
    | VideoFrame
    | Blob
    | ImageData

  type LanguageModelAudioInput = AudioBuffer | ArrayBufferView | ArrayBuffer | Blob

  type LanguageModelMessageContent =
    | { type: 'text'; value: string }
    | { type: 'image'; value: LanguageModelImageInput }
    | { type: 'audio'; value: LanguageModelAudioInput }

  interface LanguageModelMessage {
    role: LanguageModelMessageRole
    content: string | LanguageModelMessageContent[]
    /** On a trailing assistant message: the model continues from this text. */
    prefix?: boolean
  }

  type LanguageModelPrompt = string | LanguageModelMessage[]

  interface LanguageModelExpected {
    type: LanguageModelMessageType
    languages?: string[]
  }

  interface LanguageModelCoreOptions {
    expectedInputs?: LanguageModelExpected[]
    expectedOutputs?: LanguageModelExpected[]
    /** Web: requires the Sampling Parameters origin trial. */
    samplingMode?: LanguageModelSamplingMode
  }

  interface LanguageModelDownloadProgressEvent extends Event {
    /** Fraction downloaded, 0 to 1. */
    readonly loaded: number
  }

  interface LanguageModelCreateMonitor extends EventTarget {
    addEventListener(
      type: 'downloadprogress',
      listener: (event: LanguageModelDownloadProgressEvent) => void,
      options?: boolean | AddEventListenerOptions,
    ): void
  }

  interface LanguageModelCreateOptions extends LanguageModelCoreOptions {
    signal?: AbortSignal
    monitor?: (monitor: LanguageModelCreateMonitor) => void
    initialPrompts?: LanguageModelMessage[]
  }

  interface LanguageModelPromptOptions {
    signal?: AbortSignal
    /** A JSON Schema the response must conform to. */
    responseConstraint?: object
    /** Leave the schema out of the prompt text to save context. */
    omitResponseConstraintInput?: boolean
  }

  interface LanguageModelAppendOptions {
    signal?: AbortSignal
  }

  interface LanguageModelCloneOptions {
    signal?: AbortSignal
  }

  interface LanguageModel extends EventTarget {
    prompt(input: LanguageModelPrompt, options?: LanguageModelPromptOptions): Promise<string>
    promptStreaming(
      input: LanguageModelPrompt,
      options?: LanguageModelPromptOptions,
    ): ReadableStream<string>
    append(input: LanguageModelPrompt, options?: LanguageModelAppendOptions): Promise<undefined>
    measureContextUsage(
      input: LanguageModelPrompt,
      options?: LanguageModelPromptOptions,
    ): Promise<number>
    clone(options?: LanguageModelCloneOptions): Promise<LanguageModel>
    destroy(): void
    readonly contextUsage: number
    readonly contextWindow: number
    /** Only present when sampling parameters are available (origin trial on the web). */
    readonly samplingMode?: LanguageModelSamplingMode
    addEventListener(
      type: 'contextoverflow',
      listener: (event: Event) => void,
      options?: boolean | AddEventListenerOptions,
    ): void
    removeEventListener(
      type: 'contextoverflow',
      listener: (event: Event) => void,
      options?: boolean | EventListenerOptions,
    ): void
  }

  interface LanguageModelStatic {
    readonly prototype: LanguageModel
    availability(options?: LanguageModelCoreOptions): Promise<LanguageModelAvailability>
    create(options?: LanguageModelCreateOptions): Promise<LanguageModel>
  }

  // Declared optional on purpose: the global only exists in supporting browsers.
  var LanguageModel: LanguageModelStatic | undefined
}
