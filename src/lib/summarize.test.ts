import { summarizeOptions, summarizePrompt } from './summarize'

describe('summaries for the API log', () => {
  it('summarizes create and prompt options', () => {
    expect(
      summarizeOptions({
        expectedInputs: [{ type: 'text', languages: ['en'] }, { type: 'image' }],
        expectedOutputs: [{ type: 'text', languages: ['en'] }],
        samplingMode: 'balanced',
        initialPrompts: [{ role: 'system', content: 'x' }],
        responseConstraint: {},
        omitResponseConstraintInput: true,
        signal: new AbortController().signal,
      }),
    ).toBe(
      'inputs=text[en]+image outputs=text[en] samplingMode=balanced initialPrompts=1 responseConstraint=schema omitResponseConstraintInput signal',
    )
    expect(summarizeOptions()).toBe('(no options)')
  })

  it('summarizes string and message prompts', () => {
    expect(summarizePrompt('Hello   world')).toBe('"Hello world" (13 chars)')
    expect(
      summarizePrompt([
        {
          role: 'user',
          content: [
            { type: 'text', value: 'x' },
            { type: 'image', value: new Blob() },
          ],
        },
        { role: 'assistant', content: 'Sure', prefix: true },
      ]),
    ).toBe('2 messages: user(text+image), assistant(text)[prefix]')
  })
})
