import { buildJsonExplainPrompt, MAX_JSON_CHARS, prepareJson } from './jsonExplain'
import { buildSpellCheckPrompt, toSpellCheckResult } from './spellCheck'

describe('toSpellCheckResult', () => {
  it('accepts the expected shape and drops no-op corrections', () => {
    expect(
      toSpellCheckResult({
        corrected: 'The fox',
        corrections: [
          { original: 'Teh', suggestion: 'The', reason: 'Typo' },
          { original: 'fox', suggestion: 'fox ', reason: 'Nothing' },
        ],
      }),
    ).toEqual({
      corrected: 'The fox',
      corrections: [{ original: 'Teh', suggestion: 'The', reason: 'Typo' }],
    })
  })

  it('rejects other shapes', () => {
    expect(toSpellCheckResult(null)).toBeNull()
    expect(toSpellCheckResult([])).toBeNull()
    expect(toSpellCheckResult({ corrected: 1, corrections: [] })).toBeNull()
    expect(toSpellCheckResult({ corrected: 'x' })).toBeNull()
    expect(toSpellCheckResult({ corrected: 'x', corrections: [{ original: 'a' }] })).toBeNull()
  })
})

describe('buildSpellCheckPrompt', () => {
  it('names the language and ends with the text', () => {
    const prompt = buildSpellCheckPrompt('Bonjuor', 'French')
    expect(prompt).toContain('French text')
    expect(prompt.endsWith('Text:\nBonjuor')).toBe(true)
  })
})

describe('prepareJson', () => {
  it('minifies valid JSON and describes its top level', () => {
    expect(prepareJson('{\n  "type": "Feature",\n  "id": 3\n}')).toEqual({
      valid: true,
      payload: '{"type":"Feature","id":3}',
      truncated: false,
      summary: 'an object with 2 keys (type, id)',
    })
    expect(prepareJson('[1]')).toMatchObject({ summary: 'an array of 1 item' })
    expect(prepareJson('{}')).toMatchObject({ summary: 'an empty object' })
    expect(prepareJson('42')).toMatchObject({ summary: 'a single number value' })
    expect(prepareJson('null')).toMatchObject({ summary: 'a single null value' })
  })

  it('lists at most eight keys', () => {
    const keys = Object.fromEntries(Array.from({ length: 10 }, (_, index) => [`k${index}`, index]))
    expect(prepareJson(JSON.stringify(keys))).toMatchObject({
      summary: 'an object with 10 keys (k0, k1, k2, k3, k4, k5, k6, k7, …)',
    })
  })

  it('keeps invalid JSON as text, with the parse error', () => {
    const prepared = prepareJson('  {"a": 1,  ')
    expect(prepared.valid).toBe(false)
    expect(prepared.payload).toBe('{"a": 1,')
    expect(prepared.valid ? '' : prepared.error).not.toBe('')
  })

  it('truncates long documents', () => {
    const long = JSON.stringify({ text: 'x'.repeat(MAX_JSON_CHARS * 2) })
    const prepared = prepareJson(long)
    expect(prepared.truncated).toBe(true)
    expect(prepared.payload).toHaveLength(MAX_JSON_CHARS)
  })
})

describe('buildJsonExplainPrompt', () => {
  it('describes valid JSON and asks for a best guess', () => {
    const prompt = buildJsonExplainPrompt(prepareJson('{"a":1}'))
    expect(prompt).toContain('The document is an object with 1 key (a).')
    expect(prompt).toContain('Best guess:')
    expect(prompt.endsWith('{"a":1}')).toBe(true)
  })

  it('warns about invalid and truncated input', () => {
    const invalid = buildJsonExplainPrompt(prepareJson('{oops'))
    expect(invalid).toContain('not valid JSON')
    const truncated = buildJsonExplainPrompt(prepareJson(`"${'y'.repeat(MAX_JSON_CHARS)}"`))
    expect(truncated).toContain(`Only the first ${MAX_JSON_CHARS} characters`)
  })
})
