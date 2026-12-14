import type { ApiLogger } from './apiLog'
import {
  appendMessages,
  assertUserActivation,
  buildCoreOptions,
  checkAvailability,
  cloneSession,
  createSession,
  destroySession,
  getLanguageModel,
  isPromptApiSupported,
  isSamplingModeSupported,
  measureContextUsage,
  onSessionActivity,
  promptOnce,
  readContextUsage,
  readSamplingMode,
  streamPrompt,
} from './promptApi'
import { PromptApiMissingError } from './errors'
import { installFakeLanguageModel } from '../test/fakeLanguageModel'

function recordingLogger() {
  const calls: { name: string; summary: string; outcome?: string; detail?: string }[] = []
  const events: { name: string; detail: string }[] = []
  const logger: ApiLogger = {
    begin(name, summary) {
      const call: (typeof calls)[number] = { name, summary }
      calls.push(call)
      return (outcome, detail) => {
        call.outcome = outcome
        call.detail = detail
      }
    },
    event(name, detail) {
      events.push({ name, detail })
    },
  }
  return { logger, calls, events }
}

async function collect(stream: AsyncIterable<string>): Promise<string[]> {
  const chunks: string[] = []
  for await (const chunk of stream) chunks.push(chunk)
  return chunks
}

describe('feature detection', () => {
  it('reports the API as missing when LanguageModel is not on self', () => {
    expect(isPromptApiSupported()).toBe(false)
    expect(getLanguageModel()).toBeNull()
    expect(isSamplingModeSupported()).toBe(false)
  })

  it('detects LanguageModel installed on self', () => {
    const fake = installFakeLanguageModel()
    expect(isPromptApiSupported()).toBe(true)
    expect(getLanguageModel()).toBe(fake.LanguageModel)
  })

  it('detects samplingMode only when the session prototype exposes it', () => {
    installFakeLanguageModel({ samplingModeSupported: false })
    expect(isSamplingModeSupported()).toBe(false)
    installFakeLanguageModel({ samplingModeSupported: true })
    expect(isSamplingModeSupported()).toBe(true)
  })

  it('rejects calls with PromptApiMissingError when the API is missing', async () => {
    await expect(checkAvailability({})).rejects.toBeInstanceOf(PromptApiMissingError)
    await expect(createSession({})).rejects.toBeInstanceOf(PromptApiMissingError)
  })
})

describe('buildCoreOptions', () => {
  it('declares text input and output in the chosen language', () => {
    expect(
      buildCoreOptions({ inputs: ['text'], language: 'ja', samplingMode: null }, false),
    ).toEqual({
      expectedInputs: [{ type: 'text', languages: ['ja'] }],
      expectedOutputs: [{ type: 'text', languages: ['ja'] }],
    })
  })

  it('adds image and audio inputs without languages and always keeps text', () => {
    const options = buildCoreOptions(
      { inputs: ['image', 'audio'], language: 'en', samplingMode: null },
      false,
    )
    expect(options.expectedInputs).toEqual([
      { type: 'text', languages: ['en'] },
      { type: 'image' },
      { type: 'audio' },
    ])
  })

  it('passes samplingMode only when supported', () => {
    const config = { inputs: ['text'], language: 'en', samplingMode: 'creative' } as const
    expect(buildCoreOptions(config, false)).not.toHaveProperty('samplingMode')
    expect(buildCoreOptions(config, true)).toHaveProperty('samplingMode', 'creative')
  })
})

describe('assertUserActivation', () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'userActivation')
  })

  function setActivation(isActive: boolean) {
    Object.defineProperty(navigator, 'userActivation', {
      value: { isActive, hasBeenActive: isActive },
      configurable: true,
    })
  }

  it('throws NotAllowedError when a download is needed without activation', () => {
    setActivation(false)
    expect(() => assertUserActivation('downloadable')).toThrow(
      expect.objectContaining({ name: 'NotAllowedError' }),
    )
    expect(() => assertUserActivation('downloading')).toThrow()
  })

  it('allows create() when activated or the model is already available', () => {
    setActivation(false)
    expect(() => assertUserActivation('available')).not.toThrow()
    setActivation(true)
    expect(() => assertUserActivation('downloadable')).not.toThrow()
  })
})

describe('API calls', () => {
  const options = buildCoreOptions({ inputs: ['text'], language: 'en', samplingMode: null }, false)

  it('passes the same options to availability() and logs the result', async () => {
    const fake = installFakeLanguageModel({ availability: 'downloadable' })
    const { logger, calls } = recordingLogger()
    await expect(checkAvailability(options, logger)).resolves.toBe('downloadable')
    expect(fake.availabilityCalls).toEqual([options])
    expect(calls).toEqual([
      {
        name: 'LanguageModel.availability',
        summary: 'inputs=text[en] outputs=text[en]',
        outcome: 'success',
        detail: 'downloadable',
      },
    ])
  })

  it('creates a session with a monitor that reports download progress', async () => {
    const fake = installFakeLanguageModel({
      availability: 'downloadable',
      downloadSteps: [0, 0.5, 1],
    })
    const { logger, events } = recordingLogger()
    const progress: number[] = []
    const session = await createSession(
      { ...options, initialPrompts: [{ role: 'system', content: 'Be brief.' }] },
      { logger, onDownloadProgress: (loaded) => progress.push(loaded) },
    )
    expect(progress).toEqual([0, 0.5, 1])
    expect(events.map((event) => event.detail)).toEqual(['loaded=0%', 'loaded=50%', 'loaded=100%'])
    expect(fake.createCalls[0]).toMatchObject({
      ...options,
      initialPrompts: [{ role: 'system', content: 'Be brief.' }],
    })
    expect(typeof fake.createCalls[0]?.monitor).toBe('function')
    expect(readContextUsage(session)).toEqual({ usage: 2, window: 4096 })
  })

  it('maps create() failures into logged errors and re-throws', async () => {
    const fake = installFakeLanguageModel()
    fake.failNext('create', new DOMException('nope', 'NotSupportedError'))
    const { logger, calls } = recordingLogger()
    await expect(createSession(options, { logger })).rejects.toMatchObject({
      name: 'NotSupportedError',
    })
    expect(calls[0]).toMatchObject({ outcome: 'error', detail: 'Not supported with these options' })
  })

  it('prompts once and passes prompt options through', async () => {
    const fake = installFakeLanguageModel({ respond: () => '{"ok":true}' })
    const session = await createSession(options)
    const schema = { type: 'object' }
    await expect(
      promptOnce(session, 'check', {
        responseConstraint: schema,
        omitResponseConstraintInput: true,
      }),
    ).resolves.toBe('{"ok":true}')
    expect(fake.promptCalls[0]?.options).toEqual({
      responseConstraint: schema,
      omitResponseConstraintInput: true,
    })
  })

  it('streams chunks as deltas and logs the chunk count', async () => {
    installFakeLanguageModel({ respond: () => 'one two three' })
    const session = await createSession(options)
    const { logger, calls } = recordingLogger()
    await expect(collect(streamPrompt(session, 'hi', {}, logger))).resolves.toEqual([
      'one ',
      'two ',
      'three',
    ])
    expect(calls[0]).toMatchObject({
      name: 'session.promptStreaming',
      outcome: 'success',
      detail: '3 chunks',
    })
  })

  it('reports an aborted stream as AbortError', async () => {
    const fake = installFakeLanguageModel({ respond: () => 'a b c', manualStreaming: true })
    const session = await createSession(options)
    const controller = new AbortController()
    const { logger, calls } = recordingLogger()
    const chunks: string[] = []
    const run = (async () => {
      for await (const chunk of streamPrompt(
        session,
        'hi',
        { signal: controller.signal },
        logger,
      )) {
        chunks.push(chunk)
        controller.abort()
      }
    })()
    fake.releaseChunks(1)
    await expect(run).rejects.toMatchObject({ name: 'AbortError' })
    expect(chunks).toEqual(['a '])
    expect(calls[0]?.outcome).toBe('aborted')
  })

  it('surfaces QuotaExceededError with requested and contextWindow', async () => {
    installFakeLanguageModel({ contextWindow: 5 })
    const session = await createSession(options)
    await expect(promptOnce(session, 'one two three four five six seven')).rejects.toMatchObject({
      name: 'QuotaExceededError',
      requested: 7,
      contextWindow: 5,
    })
  })

  it('appends, clones independently and destroys sessions', async () => {
    installFakeLanguageModel()
    const session = await createSession(options)
    await appendMessages(session, [{ role: 'user', content: 'remember this' }])
    expect(readContextUsage(session).usage).toBe(2)
    const copy = await cloneSession(session)
    await promptOnce(copy, 'only in the clone')
    expect(readContextUsage(copy).usage).toBeGreaterThan(readContextUsage(session).usage ?? 0)
    destroySession(session)
    await expect(promptOnce(session, 'again')).rejects.toMatchObject({ name: 'InvalidStateError' })
  })

  it('feature-detects measureContextUsage', async () => {
    installFakeLanguageModel({ measureSupported: false })
    const session = await createSession(options)
    await expect(measureContextUsage(session, 'hello')).rejects.toMatchObject({
      name: 'NotSupportedError',
    })
    installFakeLanguageModel()
    const measured = await createSession(options)
    await expect(measureContextUsage(measured, 'hello there')).resolves.toBe(2)
  })

  it('notifies activity listeners after calls that change context usage', async () => {
    installFakeLanguageModel()
    const session = await createSession(options)
    const listener = vi.fn()
    const unsubscribe = onSessionActivity(listener)
    await promptOnce(session, 'hi')
    await appendMessages(session, [{ role: 'user', content: 'x' }])
    unsubscribe()
    await promptOnce(session, 'hi')
    expect(listener).toHaveBeenCalledTimes(2)
  })

  it('reads samplingMode only when exposed', async () => {
    installFakeLanguageModel({ samplingModeSupported: true })
    const session = await createSession({ ...options, samplingMode: 'creative' })
    expect(readSamplingMode(session)).toBe('creative')
    installFakeLanguageModel({ samplingModeSupported: false })
    expect(readSamplingMode(await createSession(options))).toBeNull()
    expect(readSamplingMode(null)).toBeNull()
  })
})
