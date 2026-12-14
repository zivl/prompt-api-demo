import {
  availabilitySnippet,
  chatSnippet,
  createSessionSnippet,
  generativeUiSnippet,
  mediaPromptSnippet,
  oneShotStreamSnippet,
  multimodalSnippet,
  sessionLabSnippet,
  structuredSnippet,
  voiceAssistantSnippet,
} from './codeSnippets'

const options: LanguageModelCoreOptions = {
  expectedInputs: [{ type: 'text', languages: ['en'] }],
  expectedOutputs: [{ type: 'text', languages: ['en'] }],
}

// Compiles (without running) the snippet as the body of an async function,
// which allows the top-level `await` the snippets use.
async function asyncProbe(): Promise<void> {
  await Promise.resolve()
}
const AsyncFunction = (
  Object.getPrototypeOf(asyncProbe) as { constructor: new (body: string) => unknown }
).constructor

function expectValidJavaScript(code: string) {
  expect(() => new AsyncFunction(code)).not.toThrow()
}

describe('code snippets', () => {
  it('produce valid JavaScript for every demo', () => {
    const snippets = [
      availabilitySnippet(options),
      createSessionSnippet(options, 'Say "hi" `politely`'),
      chatSnippet({ options, systemPrompt: 'Be brief.', prefill: null }),
      chatSnippet({ options, systemPrompt: 'Be brief.', prefill: 'Sure:\n' }),
      structuredSnippet({
        options,
        prompt: 'Classify "this"',
        schemaText: '{ "type": "boolean" }',
        omitResponseConstraintInput: true,
      }),
      multimodalSnippet({ kind: 'image', options, prompt: 'Describe this image.' }),
      multimodalSnippet({ kind: 'audio', options, prompt: 'Transcribe.' }),
      sessionLabSnippet(options, 'Be brief.'),
      mediaPromptSnippet({
        options,
        prompt: 'Compare A and B.',
        setup: 'const [a, b] = files;',
        parts: ["{ type: 'image', value: a }", "{ type: 'image', value: b }"],
      }),
      mediaPromptSnippet({
        options,
        prompt: 'Summarize.',
        setup: 'const frameParts = [];',
        parts: ['...frameParts'],
      }),
      oneShotStreamSnippet({ options, systemPrompt: 'Identify JSON.', prompt: '{"a": `1`}' }),
      generativeUiSnippet({
        options,
        systemPrompt: 'Make a card.',
        prompt: 'Data: {"a":1}',
        csp: "default-src 'none'; style-src 'unsafe-inline'",
      }),
      voiceAssistantSnippet({ options, systemPrompt: "Talk like a 'pirate'.", lang: 'en' }),
    ]
    snippets.forEach(expectValidJavaScript)
  })

  it('reflect the current options', () => {
    expect(availabilitySnippet({ ...options, samplingMode: 'creative' })).toContain(
      '"samplingMode": "creative"',
    )
    expect(chatSnippet({ options, systemPrompt: 'x', prefill: 'Sure:' })).toContain(
      '{ role: \'assistant\', content: "Sure:", prefix: true }',
    )
    expect(chatSnippet({ options, systemPrompt: 'x', prefill: null })).not.toContain('prefix: true')
    expect(
      structuredSnippet({
        options,
        prompt: 'p',
        schemaText: '{}',
        omitResponseConstraintInput: false,
      }),
    ).toContain('omitResponseConstraintInput: false')
    expect(multimodalSnippet({ kind: 'audio', options, prompt: 'p' })).toContain("type: 'audio'")
  })
})
