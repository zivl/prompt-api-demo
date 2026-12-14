import {
  availabilitySnippet,
  chatSnippet,
  createSessionSnippet,
  multimodalSnippet,
  sessionLabSnippet,
  structuredSnippet,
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
