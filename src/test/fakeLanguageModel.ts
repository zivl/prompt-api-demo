/**
 * A configurable in-memory stand-in for Chrome's `LanguageModel`, installed on
 * `globalThis` per test. It mirrors the documented API shape closely enough to
 * drive the real wrapper, hooks and components:
 *
 * - availability() with a fixed value or a function of the options
 * - create() that fires `downloadprogress` (automatically or step by step)
 * - prompt() / promptStreaming() (a real ReadableStream, optionally gated chunk by chunk)
 * - append(), clone(), destroy(), measureContextUsage(), contextUsage/contextWindow
 * - `contextoverflow` events and QuotaExceededError when input cannot fit
 * - AbortSignal handling everywhere, plus one-shot error injection
 */

export type FakeMethod = 'availability' | 'create' | 'prompt' | 'append' | 'clone' | 'measure'

export interface FakeLanguageModelOptions {
  availability?:
    | LanguageModelAvailability
    | ((options: LanguageModelCoreOptions | undefined) => LanguageModelAvailability)
  /** `loaded` values emitted by create() when the model still needs downloading. */
  downloadSteps?: number[]
  /** When true, create() waits for `completeDownload()`; emit progress with `emitDownloadProgress()`. */
  manualDownload?: boolean
  respond?: (input: LanguageModelPrompt, session: FakeLanguageModelSession) => string
  /** Splits a response into stream chunks. Defaults to word-by-word. */
  chunk?: (response: string) => string[]
  /** When true, each streamed chunk waits for `releaseChunks()`. */
  manualStreaming?: boolean
  contextWindow?: number
  samplingModeSupported?: boolean
  measureSupported?: boolean
}

export interface FakePromptCall {
  session: FakeLanguageModelSession
  method: 'prompt' | 'promptStreaming'
  input: LanguageModelPrompt
  options: LanguageModelPromptOptions | undefined
}

export interface FakeLanguageModelHandle {
  readonly LanguageModel: LanguageModelStatic
  readonly sessions: FakeLanguageModelSession[]
  readonly availabilityCalls: (LanguageModelCoreOptions | undefined)[]
  readonly createCalls: LanguageModelCreateOptions[]
  readonly promptCalls: FakePromptCall[]
  setAvailability(value: LanguageModelAvailability): void
  /** The next call to `method` rejects with `error`. */
  failNext(method: FakeMethod, error: unknown): void
  emitDownloadProgress(loaded: number): void
  completeDownload(): void
  releaseChunks(count?: number): void
  uninstall(): void
}

const IMAGE_TOKENS = 64
const AUDIO_TOKENS = 64

/** Rough token count: one per word, a fixed cost per image or audio part. */
export function countTokens(input: LanguageModelPrompt | LanguageModelMessage[]): number {
  const words = (text: string) => text.split(/\s+/).filter(Boolean).length
  if (typeof input === 'string') return words(input)
  return input.reduce((total, message) => {
    if (typeof message.content === 'string') return total + words(message.content)
    return (
      total +
      message.content.reduce((sum, part) => {
        if (part.type === 'text') return sum + words(part.value)
        return sum + (part.type === 'image' ? IMAGE_TOKENS : AUDIO_TOKENS)
      }, 0)
    )
  }, 0)
}

export function lastUserText(input: LanguageModelPrompt): string {
  if (typeof input === 'string') return input
  const user = [...input].reverse().find((message) => message.role === 'user')
  if (!user) return ''
  if (typeof user.content === 'string') return user.content
  return user.content
    .flatMap((part) => (part.type === 'text' ? [part.value] : [`[${part.type}]`]))
    .join(' ')
}

export function createQuotaExceededError(requested: number, contextWindow: number): DOMException {
  return Object.assign(
    new DOMException('The input is too large for the context window.', 'QuotaExceededError'),
    { requested, contextWindow },
  )
}

function rejectWith<T>(error: unknown): Promise<T> {
  // Under jsdom, DOMException does not inherit from Error, so check both.
  const reason =
    error instanceof Error || error instanceof DOMException ? error : new Error(String(error))
  return Promise.reject(reason)
}

function abortError(): DOMException {
  return new DOMException('The operation was aborted.', 'AbortError')
}

function schemaTokens(options: LanguageModelPromptOptions | undefined): number {
  if (!options?.responseConstraint || options.omitResponseConstraintInput) return 0
  return countTokens(JSON.stringify(options.responseConstraint).replace(/[{}[\]",:]/g, ' '))
}

function wordChunks(response: string): string[] {
  return response.match(/\s*\S+\s*/g) ?? [response]
}

interface SessionState {
  respond: (input: LanguageModelPrompt, session: FakeLanguageModelSession) => string
  chunk: (response: string) => string[]
  manualStreaming: boolean
  takeFailure: (method: FakeMethod) => unknown
  acquireChunk: () => Promise<void>
  promptCalls: FakePromptCall[]
  register: (session: FakeLanguageModelSession) => void
}

interface SessionInit {
  contextWindow: number
  samplingMode: LanguageModelSamplingMode
  history: LanguageModelMessage[]
  usage: number
}

const NO_FAILURE = Symbol('no failure')

export class FakeLanguageModelSession extends EventTarget {
  readonly history: LanguageModelMessage[]
  destroyed = false
  private usage: number
  private readonly window: number
  private readonly mode: LanguageModelSamplingMode
  private readonly activeStreams = new Set<ReadableStreamDefaultController<string>>()
  private readonly state: SessionState

  constructor(init: SessionInit, state: SessionState) {
    super()
    this.history = init.history
    this.usage = init.usage
    this.window = init.contextWindow
    this.mode = init.samplingMode
    this.state = state
  }

  get contextUsage(): number {
    return this.usage
  }

  get contextWindow(): number {
    return this.window
  }

  /** Read by the samplingMode getter that installFakeLanguageModel adds when supported. */
  get currentSamplingMode(): LanguageModelSamplingMode {
    return this.mode
  }

  /** Checks destroyed state, injected failures and quota; returns the token cost. */
  private admit(
    method: FakeMethod,
    input: LanguageModelPrompt,
    options?: LanguageModelPromptOptions,
  ): number {
    if (this.destroyed) throw new DOMException('The session was destroyed.', 'InvalidStateError')
    if (options?.signal?.aborted) throw abortError()
    const failure = this.state.takeFailure(method)
    if (failure !== NO_FAILURE) throw failure
    const tokens = countTokens(input) + schemaTokens(options)
    if (tokens > this.window) throw createQuotaExceededError(tokens, this.window)
    if (this.usage + tokens > this.window) this.overflow()
    return tokens
  }

  /** Drops every turn except a leading system prompt, then fires `contextoverflow`. */
  private overflow(): void {
    const system = this.history[0]?.role === 'system' ? [this.history[0]] : []
    this.history.splice(0, this.history.length, ...system)
    this.usage = countTokens(system)
    this.dispatchEvent(new Event('contextoverflow'))
  }

  private commit(input: LanguageModelPrompt, inputTokens: number, response: string): void {
    const messages: LanguageModelMessage[] =
      typeof input === 'string' ? [{ role: 'user', content: input }] : input
    this.history.push(...messages, { role: 'assistant', content: response })
    this.usage = Math.min(this.window, this.usage + inputTokens + countTokens(response))
  }

  prompt(input: LanguageModelPrompt, options?: LanguageModelPromptOptions): Promise<string> {
    this.state.promptCalls.push({ session: this, method: 'prompt', input, options })
    try {
      const tokens = this.admit('prompt', input, options)
      const response = this.state.respond(input, this)
      this.commit(input, tokens, response)
      return Promise.resolve(response)
    } catch (error) {
      return rejectWith(error)
    }
  }

  promptStreaming(
    input: LanguageModelPrompt,
    options?: LanguageModelPromptOptions,
  ): ReadableStream<string> {
    this.state.promptCalls.push({ session: this, method: 'promptStreaming', input, options })
    let tokens = 0
    let setupError: unknown = null
    try {
      tokens = this.admit('prompt', input, options)
    } catch (error) {
      setupError = error
    }
    const response = setupError ? '' : this.state.respond(input, this)
    const chunks = this.state.chunk(response)
    let index = 0
    let finished = false
    const signal = options?.signal
    const streams = this.activeStreams

    return new ReadableStream<string>(
      {
        start: (controller) => {
          if (setupError) {
            finished = true
            controller.error(setupError)
            return
          }
          streams.add(controller)
          signal?.addEventListener('abort', () => {
            if (finished) return
            finished = true
            streams.delete(controller)
            controller.error(abortError())
          })
        },
        pull: async (controller) => {
          if (finished) return
          if (index < chunks.length) {
            if (this.state.manualStreaming) await this.state.acquireChunk()
            else await Promise.resolve()
            if (finished) return
            controller.enqueue(chunks[index] ?? '')
            index += 1
            return
          }
          finished = true
          streams.delete(controller)
          this.commit(input, tokens, response)
          controller.close()
        },
        cancel: () => {
          finished = true
        },
      },
      { highWaterMark: 0 },
    )
  }

  append(input: LanguageModelPrompt, options?: LanguageModelAppendOptions): Promise<undefined> {
    try {
      const tokens = this.admit('append', input, options)
      const messages: LanguageModelMessage[] =
        typeof input === 'string' ? [{ role: 'user', content: input }] : input
      this.history.push(...messages)
      this.usage += tokens
      return Promise.resolve(undefined)
    } catch (error) {
      return rejectWith(error)
    }
  }

  measureContextUsage(
    input: LanguageModelPrompt,
    options?: LanguageModelPromptOptions,
  ): Promise<number> {
    const failure = this.state.takeFailure('measure')
    if (failure !== NO_FAILURE) return rejectWith(failure)
    return Promise.resolve(countTokens(input) + schemaTokens(options))
  }

  clone(options?: LanguageModelCloneOptions): Promise<FakeLanguageModelSession> {
    if (this.destroyed) {
      return Promise.reject(new DOMException('The session was destroyed.', 'InvalidStateError'))
    }
    if (options?.signal?.aborted) return Promise.reject(abortError())
    const failure = this.state.takeFailure('clone')
    if (failure !== NO_FAILURE) return rejectWith(failure)
    const Session = this.constructor as new (
      init: SessionInit,
      state: SessionState,
    ) => FakeLanguageModelSession
    const copy = new Session(
      {
        contextWindow: this.window,
        samplingMode: this.mode,
        history: this.history.map((message) => ({ ...message })),
        usage: this.usage,
      },
      this.state,
    )
    this.state.register(copy)
    return Promise.resolve(copy)
  }

  destroy(): void {
    this.destroyed = true
    for (const controller of this.activeStreams) controller.error(abortError())
    this.activeStreams.clear()
  }
}

export function uninstallFakeLanguageModel(): void {
  Reflect.deleteProperty(globalThis, 'LanguageModel')
}

export function installFakeLanguageModel(
  options: FakeLanguageModelOptions = {},
): FakeLanguageModelHandle {
  const {
    downloadSteps = [0, 0.5, 1],
    manualDownload = false,
    respond = (input) => `Echo: ${lastUserText(input)}`,
    chunk = wordChunks,
    manualStreaming = false,
    contextWindow = 4096,
    samplingModeSupported = false,
    measureSupported = true,
  } = options

  let availability = options.availability ?? 'available'
  const failures = new Map<FakeMethod, unknown[]>()
  const sessions: FakeLanguageModelSession[] = []
  const availabilityCalls: (LanguageModelCoreOptions | undefined)[] = []
  const createCalls: LanguageModelCreateOptions[] = []
  const promptCalls: FakePromptCall[] = []

  let monitorTarget: EventTarget | null = null
  let finishDownload: (() => void) | null = null

  let chunkCredits = 0
  const chunkWaiters: (() => void)[] = []

  const takeFailure = (method: FakeMethod): unknown => {
    const queue = failures.get(method)
    return queue?.length ? queue.shift() : NO_FAILURE
  }

  const currentAvailability = (opts: LanguageModelCoreOptions | undefined) =>
    typeof availability === 'function' ? availability(opts) : availability

  const emitProgress = (loaded: number) => {
    monitorTarget?.dispatchEvent(Object.assign(new Event('downloadprogress'), { loaded }))
  }

  const state: SessionState = {
    respond,
    chunk,
    manualStreaming,
    takeFailure,
    promptCalls,
    register: (session) => sessions.push(session),
    acquireChunk: () => {
      if (chunkCredits > 0) {
        chunkCredits -= 1
        return Promise.resolve()
      }
      return new Promise((resolve) => chunkWaiters.push(resolve))
    },
  }

  class InstalledSession extends FakeLanguageModelSession {
    static availability(opts?: LanguageModelCoreOptions): Promise<LanguageModelAvailability> {
      availabilityCalls.push(opts)
      const failure = takeFailure('availability')
      if (failure !== NO_FAILURE) return rejectWith(failure)
      return Promise.resolve(currentAvailability(opts))
    }

    static async create(opts: LanguageModelCreateOptions = {}): Promise<FakeLanguageModelSession> {
      createCalls.push(opts)
      const { signal } = opts
      if (signal?.aborted) throw abortError()
      const failure = takeFailure('create')
      if (failure !== NO_FAILURE) throw failure
      const state0 = currentAvailability(opts)
      if (state0 === 'unavailable') {
        throw new DOMException('The requested options are not supported.', 'NotSupportedError')
      }
      if (state0 === 'downloadable' || state0 === 'downloading') {
        const monitor = new EventTarget()
        monitorTarget = monitor
        opts.monitor?.(monitor as LanguageModelCreateMonitor)
        await new Promise<void>((resolve, reject) => {
          const onAbort = () => reject(abortError())
          signal?.addEventListener('abort', onAbort, { once: true })
          const done = () => {
            signal?.removeEventListener('abort', onAbort)
            resolve()
          }
          if (manualDownload) {
            finishDownload = done
            return
          }
          void (async () => {
            for (const loaded of downloadSteps) {
              await Promise.resolve()
              if (signal?.aborted) return
              emitProgress(loaded)
            }
            done()
          })()
        })
        monitorTarget = null
        finishDownload = null
        if (typeof availability !== 'function') availability = 'available'
      }
      const history: LanguageModelMessage[] = (opts.initialPrompts ?? []).map((message) => ({
        ...message,
      }))
      const session = new InstalledSession(
        {
          contextWindow,
          samplingMode: opts.samplingMode ?? 'balanced',
          history,
          usage: countTokens(history),
        },
        state,
      )
      sessions.push(session)
      return session
    }
  }

  if (samplingModeSupported) {
    Object.defineProperty(InstalledSession.prototype, 'samplingMode', {
      get(this: FakeLanguageModelSession) {
        return this.currentSamplingMode
      },
      configurable: true,
    })
  }
  if (!measureSupported) {
    Object.defineProperty(InstalledSession.prototype, 'measureContextUsage', {
      value: undefined,
      configurable: true,
    })
  }

  // The fake intentionally mirrors only the documented members, so its static
  // side is a structural match for LanguageModelStatic that TS cannot prove.
  const LanguageModel = InstalledSession as unknown as LanguageModelStatic
  Object.defineProperty(globalThis, 'LanguageModel', {
    value: LanguageModel,
    configurable: true,
    writable: true,
  })

  return {
    LanguageModel,
    sessions,
    availabilityCalls,
    createCalls,
    promptCalls,
    setAvailability: (value) => {
      availability = value
    },
    failNext: (method, error) => {
      failures.set(method, [...(failures.get(method) ?? []), error])
    },
    emitDownloadProgress: emitProgress,
    completeDownload: () => finishDownload?.(),
    releaseChunks: (count = 1) => {
      for (let i = 0; i < count; i += 1) {
        const waiter = chunkWaiters.shift()
        if (waiter) waiter()
        else chunkCredits += 1
      }
    },
    uninstall: uninstallFakeLanguageModel,
  }
}
