import {
  buildGenerationPrompt,
  DATA_SAMPLES,
  extractHtml,
  MAX_DATA_CHARS,
  prepareData,
  PREVIEW_CSP,
  previewDocument,
  sampleText,
} from './generativeUi'

describe('prepareData', () => {
  it('minifies valid JSON', () => {
    expect(prepareData('{\n  "a": [1, 2]\n}')).toEqual({ ok: true, minified: '{"a":[1,2]}' })
  })

  it('rejects empty, invalid and oversized input', () => {
    expect(prepareData('  ')).toMatchObject({ ok: false, reason: 'empty' })
    expect(prepareData('{"a":')).toMatchObject({ ok: false, reason: 'invalid' })
    const big = JSON.stringify({ text: 'x'.repeat(MAX_DATA_CHARS) })
    expect(prepareData(big)).toMatchObject({ ok: false, reason: 'too-long' })
  })

  it('accepts every sample', () => {
    for (const sample of DATA_SAMPLES) expect(prepareData(sampleText(sample)).ok).toBe(true)
  })
})

describe('buildGenerationPrompt', () => {
  it('includes the data and only the instructions that were given', () => {
    expect(buildGenerationPrompt('{"a":1}', '', '  ')).toBe(
      'Data (JSON):\n{"a":1}\n\nWrite the HTML card now.',
    )
    const prompt = buildGenerationPrompt('{"a":1}', 'dark', ' Big price ')
    expect(prompt).toContain('Visual style: dark.')
    expect(prompt).toContain('Extra instructions: Big price')
  })
})

describe('extractHtml', () => {
  it('returns plain HTML unchanged', () => {
    expect(extractHtml('<style>.card{}</style><article class="card">Hi</article>')).toBe(
      '<style>.card{}</style><article class="card">Hi</article>',
    )
  })

  it('drops Markdown fences and prose around the HTML', () => {
    expect(extractHtml('```html\n<article>Hi</article>\n```')).toBe('<article>Hi</article>')
    expect(extractHtml('Here is your card:\n<article>Hi</article>\n```\nEnjoy!')).toBe(
      '<article>Hi</article>',
    )
  })

  it('handles partial replies while streaming', () => {
    expect(extractHtml('```ht')).toBe('')
    expect(extractHtml('```html\n<sty')).toBe('<sty')
    expect(extractHtml('')).toBe('')
  })
})

describe('previewDocument', () => {
  it('wraps the HTML with a CSP that blocks network access and inert links', () => {
    const doc = previewDocument('<article>Hi</article>', 'dark')
    expect(doc).toContain(`<meta http-equiv="Content-Security-Policy" content="${PREVIEW_CSP}">`)
    expect(PREVIEW_CSP).toContain("default-src 'none'")
    expect(doc).toContain('color-scheme: dark')
    expect(doc).toContain('a { pointer-events: none; }')
    expect(doc).toContain('<article>Hi</article>')
  })
})
