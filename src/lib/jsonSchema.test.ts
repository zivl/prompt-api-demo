import { formatJson, parseJsonSchema, parseModelJson } from './jsonSchema'

describe('parseJsonSchema', () => {
  it('accepts a valid object schema', () => {
    const result = parseJsonSchema(
      '{"type":"object","properties":{"a":{"type":"string"}},"required":["a"]}',
    )
    expect(result).toEqual({
      ok: true,
      schema: { type: 'object', properties: { a: { type: 'string' } }, required: ['a'] },
    })
  })

  it('accepts schemas built from enum or anyOf', () => {
    expect(parseJsonSchema('{"enum":["a","b"]}').ok).toBe(true)
    expect(parseJsonSchema('{"anyOf":[{"type":"string"}]}').ok).toBe(true)
    expect(parseJsonSchema('{"type":["string","null"]}').ok).toBe(true)
  })

  it.each([
    ['', 'Schema is empty.'],
    ['{"type": "object",}', 'Invalid JSON'],
    ['[1,2]', 'must be a JSON object'],
    ['null', 'must be a JSON object'],
    ['{"title":"x"}', 'needs at least one of'],
    ['{"type":"text"}', '"type" must be one of'],
    ['{"type":[]}', '"type" must be one of'],
    ['{"type":"object","properties":[]}', '"properties" must be an object'],
    ['{"type":"object","required":"a"}', '"required" must be an array'],
  ])('rejects %j', (text, message) => {
    const result = parseJsonSchema(text)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error).toContain(message)
  })
})

describe('parseModelJson', () => {
  it('parses JSON output', () => {
    expect(parseModelJson('{"x":1}')).toEqual({ ok: true, value: { x: 1 } })
    expect(parseModelJson('true')).toEqual({ ok: true, value: true })
  })

  it('surfaces the parse error', () => {
    const result = parseModelJson('{"x":')
    expect(result.ok).toBe(false)
  })

  it('pretty-prints values', () => {
    expect(formatJson({ a: [1] })).toBe('{\n  "a": [\n    1\n  ]\n}')
  })
})
