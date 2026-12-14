/**
 * Thin, typed wrapper around Chrome's built-in Prompt API (`LanguageModel`).
 *
 * All feature detection lives here: the API is new, ships behind flags and
 * origin trials, and changes between Chrome versions, so callers never touch
 * `LanguageModel` directly. Every call is reported to an optional ApiLogger.
 */
import { noopLogger, trackCall, type ApiLogger } from './apiLog'
import { createAbortError, isAbortError, mapPromptApiError, PromptApiMissingError } from './errors'
import { summarizeOptions, summarizePrompt } from '../lib/summarize'

export const SAMPLING_MODES = [
  'most-predictable',
  'predictable',
  'slightly-predictable',
  'balanced',
  'slightly-creative',
  'creative',
  'most-creative',
] as const satisfies readonly LanguageModelSamplingMode[]

export function isSamplingMode(value: string): value is LanguageModelSamplingMode {
  return (SAMPLING_MODES as readonly string[]).includes(value)
}

export const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'ja', label: 'Japanese' },
  { code: 'es', label: 'Spanish' },
  { code: 'de', label: 'German' },
  { code: 'fr', label: 'French' },
] as const

export type LanguageCode = (typeof LANGUAGES)[number]['code']

export function isLanguageCode(value: string): value is LanguageCode {
  return LANGUAGES.some((language) => language.code === value)
}

export const INPUT_TYPES = [
  'text',
  'image',
  'audio',
] as const satisfies readonly LanguageModelMessageType[]

/** UI-level model configuration, turned into API options by `buildCoreOptions`. */
export interface ModelConfig {
  inputs: readonly LanguageModelMessageType[]
  language: LanguageCode
  /** `null` leaves samplingMode unset so the browser default applies. */
  samplingMode: LanguageModelSamplingMode | null
}

export const DEFAULT_MODEL_CONFIG: ModelConfig = {
  inputs: ['text'],
  language: 'en',
  samplingMode: null,
}

// ---------------------------------------------------------------------------
// Feature detection
// ---------------------------------------------------------------------------

/** Equivalent to `'LanguageModel' in self`, the check the docs recommend. */
export function isPromptApiSupported(): boolean {
  return typeof self !== 'undefined' && 'LanguageModel' in self && self.LanguageModel !== undefined
}

export function getLanguageModel(): LanguageModelStatic | null {
  return isPromptApiSupported() ? (self.LanguageModel ?? null) : null
}

function requireLanguageModel(): LanguageModelStatic {
  const languageModel = getLanguageModel()
  if (!languageModel) throw new PromptApiMissingError()
  return languageModel
}

/**
 * `samplingMode` needs the Sampling Parameters origin trial on the web. When
 * the trial is off, Chrome does not expose the attribute, so we look for it on
 * the session prototype rather than trying a call and catching the failure.
 */
export function isSamplingModeSupported(): boolean {
  const languageModel = getLanguageModel()
  const prototype: unknown = languageModel?.prototype
  return typeof prototype === 'object' && prototype !== null && 'samplingMode' in prototype
}

/** True when the page has transient user activation (or the browser does not report it). */
export function hasUserActivation(): boolean {
  if (typeof navigator === 'undefined' || !('userActivation' in navigator)) return true
  return navigator.userActivation.isActive
}

/**
 * The docs require user activation before create() when the model still has
 * to be downloaded. Throws a NotAllowedError-shaped DOMException otherwise.
 */
export function assertUserActivation(availability: LanguageModelAvailability | null): void {
  const needsDownload = availability === 'downloadable' || availability === 'downloading'
  if (needsDownload && !hasUserActivation()) {
    throw new DOMException(
      'create() needs a click or key press to start the download.',
      'NotAllowedError',
    )
  }
}

export function supportsMeasureContextUsage(session: LanguageModel): boolean {
  return typeof session.measureContextUsage === 'function'
}

export interface ContextUsageSnapshot {
  usage: number | null
  window: number | null
}

export function readContextUsage(session: LanguageModel | null): ContextUsageSnapshot {
  if (!session) return { usage: null, window: null }
  const { contextUsage, contextWindow } = session
  return {
    usage: typeof contextUsage === 'number' ? contextUsage : null,
    window: typeof contextWindow === 'number' ? contextWindow : null,
  }
}

export function readSamplingMode(session: LanguageModel | null): LanguageModelSamplingMode | null {
  if (!session || !('samplingMode' in session)) return null
  return session.samplingMode ?? null
}

// ---------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------

/**
 * Builds the options shared by availability(), create() and prompt(). The docs
 * ask for the same options in all of them because support differs by modality
 * and language.
 */
export function buildCoreOptions(
  config: ModelConfig,
  samplingModeSupported = isSamplingModeSupported(),
): LanguageModelCoreOptions {
  const languages = [config.language]
  const inputs: readonly LanguageModelMessageType[] = config.inputs.includes('text')
    ? config.inputs
    : ['text', ...config.inputs]
  const options: LanguageModelCoreOptions = {
    expectedInputs: inputs.map((type) => (type === 'text' ? { type, languages } : { type })),
    expectedOutputs: [{ type: 'text', languages }],
  }
  if (config.samplingMode && samplingModeSupported) options.samplingMode = config.samplingMode
  return options
}

// ---------------------------------------------------------------------------
// Session activity: lets hooks re-read contextUsage after calls that change it
// ---------------------------------------------------------------------------

const sessionActivity = new EventTarget()

export function onSessionActivity(listener: () => void): () => void {
  sessionActivity.addEventListener('activity', listener)
  return () => sessionActivity.removeEventListener('activity', listener)
}

function notifySessionActivity(): void {
  sessionActivity.dispatchEvent(new Event('activity'))
}

// ---------------------------------------------------------------------------
// Calls
// ---------------------------------------------------------------------------

export function checkAvailability(
  options: LanguageModelCoreOptions,
  logger: ApiLogger = noopLogger,
): Promise<LanguageModelAvailability> {
  return trackCall(
    logger,
    'LanguageModel.availability',
    summarizeOptions(options),
    () => requireLanguageModel().availability(options),
    (value) => value,
  )
}

export interface CreateSessionHooks {
  logger?: ApiLogger
  /** Called with `loaded` (0 to 1) for each `downloadprogress` event. */
  onDownloadProgress?: (loaded: number) => void
}

export function createSession(
  options: Omit<LanguageModelCreateOptions, 'monitor'>,
  { logger = noopLogger, onDownloadProgress }: CreateSessionHooks = {},
): Promise<LanguageModel> {
  // Log download progress in 10% steps so a real download does not flood the log.
  let lastLoggedStep = -1
  const monitor = (target: LanguageModelCreateMonitor) => {
    target.addEventListener('downloadprogress', (event) => {
      const step = Math.floor(event.loaded * 10)
      if (step !== lastLoggedStep) {
        lastLoggedStep = step
        logger.event('downloadprogress', `loaded=${Math.round(event.loaded * 100)}%`)
      }
      onDownloadProgress?.(event.loaded)
    })
  }
  const fullOptions: LanguageModelCreateOptions = { ...options, monitor }
  return trackCall(
    logger,
    'LanguageModel.create',
    summarizeOptions(fullOptions),
    () => requireLanguageModel().create(fullOptions),
    (session) => {
      const { window } = readContextUsage(session)
      return window === null ? 'session ready' : `contextWindow=${window}`
    },
  )
}

export async function promptOnce(
  session: LanguageModel,
  input: LanguageModelPrompt,
  options: LanguageModelPromptOptions = {},
  logger: ApiLogger = noopLogger,
): Promise<string> {
  try {
    return await trackCall(
      logger,
      'session.prompt',
      `${summarizePrompt(input)} ${summarizeOptions(options)}`,
      () => session.prompt(input, options),
      (text) => `${text.length} chars`,
    )
  } finally {
    notifySessionActivity()
  }
}

/**
 * Yields chunks from promptStreaming(). Chunks are treated as deltas (each is
 * new text), which is what current Chrome versions emit.
 */
export async function* streamPrompt(
  session: LanguageModel,
  input: LanguageModelPrompt,
  options: LanguageModelPromptOptions = {},
  logger: ApiLogger = noopLogger,
): AsyncGenerator<string, void, undefined> {
  const end = logger.begin(
    'session.promptStreaming',
    `${summarizePrompt(input)} ${summarizeOptions(options)}`,
  )
  let settled = false
  let chunks = 0
  let reader: ReadableStreamDefaultReader<string> | null = null
  try {
    reader = session.promptStreaming(input, options).getReader()
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      chunks += 1
      yield value
    }
    settled = true
    end('success', `${chunks} chunk${chunks === 1 ? '' : 's'}`)
  } catch (error) {
    settled = true
    const aborted = isAbortError(error) || options.signal?.aborted === true
    end(
      aborted ? 'aborted' : 'error',
      aborted ? `after ${chunks} chunks` : mapPromptApiError(error).title,
    )
    throw aborted && !isAbortError(error) ? createAbortError() : error
  } finally {
    if (!settled) {
      // The consumer stopped iterating early.
      end('aborted', `consumer stopped after ${chunks} chunks`)
      await reader?.cancel().catch(() => undefined)
    }
    reader?.releaseLock()
    notifySessionActivity()
  }
}

export async function appendMessages(
  session: LanguageModel,
  messages: LanguageModelMessage[],
  options: LanguageModelAppendOptions = {},
  logger: ApiLogger = noopLogger,
): Promise<void> {
  try {
    await trackCall(logger, 'session.append', summarizePrompt(messages), () =>
      session.append(messages, options),
    )
  } finally {
    notifySessionActivity()
  }
}

export function cloneSession(
  session: LanguageModel,
  options: LanguageModelCloneOptions = {},
  logger: ApiLogger = noopLogger,
): Promise<LanguageModel> {
  return trackCall(logger, 'session.clone', summarizeOptions(options), () => session.clone(options))
}

export function measureContextUsage(
  session: LanguageModel,
  input: LanguageModelPrompt,
  options: LanguageModelPromptOptions = {},
  logger: ApiLogger = noopLogger,
): Promise<number> {
  if (!supportsMeasureContextUsage(session)) {
    return Promise.reject(
      new DOMException(
        'measureContextUsage() is not available in this browser.',
        'NotSupportedError',
      ),
    )
  }
  return trackCall(
    logger,
    'session.measureContextUsage',
    `${summarizePrompt(input)} ${summarizeOptions(options)}`,
    () => session.measureContextUsage(input, options),
    (tokens) => `${tokens} tokens`,
  )
}

export function destroySession(session: LanguageModel, logger: ApiLogger = noopLogger): void {
  const end = logger.begin('session.destroy', '')
  try {
    session.destroy()
    end('success')
  } catch (error) {
    end('error', mapPromptApiError(error).title)
  } finally {
    notifySessionActivity()
  }
}
