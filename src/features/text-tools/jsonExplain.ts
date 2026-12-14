/** Characters of JSON sent to the model. Larger documents are cut, and the model is told so. */
export const MAX_JSON_CHARS = 6000

export const JSON_EXPLAIN_SYSTEM_PROMPT =
  'You identify JSON documents. Given some JSON, say what it most likely represents: the format, standard or API it comes from, the kind of system that produces it, and what it is for. Then explain the most important fields briefly. If you are not sure, say so and name the most likely options. Never invent facts that the data does not support. Reply in plain text without Markdown.'

export interface JsonSample {
  id: string
  label: string
  text: string
}

export const JSON_SAMPLES: readonly JsonSample[] = [
  {
    id: 'geo',
    label: 'Map feature',
    text: JSON.stringify(
      {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [-122.4194, 37.7749] },
        properties: { name: 'Ferry Building', category: 'landmark' },
      },
      null,
      2,
    ),
  },
  {
    id: 'package',
    label: 'Project manifest',
    text: JSON.stringify(
      {
        name: 'my-app',
        version: '1.4.0',
        private: true,
        scripts: { dev: 'vite', build: 'tsc -b && vite build', test: 'vitest run' },
        dependencies: { react: '^19.0.0' },
        devDependencies: { typescript: '~5.8.0', vite: '^6.0.0' },
      },
      null,
      2,
    ),
  },
  {
    id: 'token',
    label: 'Token claims',
    text: JSON.stringify(
      {
        iss: 'https://auth.example.com/',
        sub: 'user_8421',
        aud: 'api.example.com',
        iat: 1767225600,
        exp: 1767229200,
        scope: 'read:orders write:orders',
      },
      null,
      2,
    ),
  },
]

export type PreparedJson =
  | { valid: true; payload: string; truncated: boolean; summary: string }
  | { valid: false; payload: string; truncated: boolean; error: string }

function plural(count: number, noun: string): string {
  return `${count} ${noun}${count === 1 ? '' : 's'}`
}

/** A short description of the top level, e.g. "an object with 3 keys (type, geometry, properties)". */
function describeShape(value: unknown): string {
  if (Array.isArray(value)) return `an array of ${plural(value.length, 'item')}`
  if (value === null || typeof value !== 'object') {
    return `a single ${value === null ? 'null' : typeof value} value`
  }
  const keys = Object.keys(value)
  if (keys.length === 0) return 'an empty object'
  const shown = keys.slice(0, 8).join(', ') + (keys.length > 8 ? ', …' : '')
  return `an object with ${plural(keys.length, 'key')} (${shown})`
}

function cut(text: string): { payload: string; truncated: boolean } {
  return text.length > MAX_JSON_CHARS
    ? { payload: text.slice(0, MAX_JSON_CHARS), truncated: true }
    : { payload: text, truncated: false }
}

/**
 * Parses the pasted text. Valid JSON is re-serialized compactly (fewer
 * tokens); invalid JSON is still sent as is, best effort.
 */
export function prepareJson(text: string): PreparedJson {
  try {
    const value = JSON.parse(text) as unknown
    return { valid: true, summary: describeShape(value), ...cut(JSON.stringify(value)) }
  } catch (error) {
    return {
      valid: false,
      error: error instanceof Error ? error.message : String(error),
      ...cut(text.trim()),
    }
  }
}

export function buildJsonExplainPrompt(prepared: PreparedJson): string {
  const notes = [
    prepared.valid
      ? `The document is ${prepared.summary}.`
      : 'The text is not valid JSON (it may be partial or have small syntax errors). Do your best anyway.',
    prepared.truncated &&
      `Only the first ${MAX_JSON_CHARS} characters are shown; the rest was cut.`,
  ].filter(Boolean)
  return [
    'What does this JSON represent?',
    ...notes,
    'Start with one line "Best guess: …", then explain.',
    '',
    prepared.payload,
  ].join('\n')
}
