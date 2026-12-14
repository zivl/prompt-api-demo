/** Validation for user-edited JSON Schemas and parsing of model JSON output. */

export type JsonObject = Record<string, unknown>

export type SchemaValidation = { ok: true; schema: JsonObject } | { ok: false; error: string }

export type JsonParseResult = { ok: true; value: unknown } | { ok: false; error: string }

const SCHEMA_TYPES = new Set(['object', 'array', 'string', 'number', 'integer', 'boolean', 'null'])

/** Keywords that make an object a usable schema even without `type`. */
const SCHEMA_KEYWORDS = ['type', 'enum', 'const', 'anyOf', 'oneOf', 'allOf', '$ref', 'properties']

function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}

function isValidTypeKeyword(type: unknown): boolean {
  if (typeof type === 'string') return SCHEMA_TYPES.has(type)
  return (
    Array.isArray(type) &&
    type.length > 0 &&
    type.every((entry) => typeof entry === 'string' && SCHEMA_TYPES.has(entry))
  )
}

/**
 * Checks that `text` is valid JSON and looks like a JSON Schema. This is a
 * structural sanity check before sending, not a full meta-schema validation:
 * the browser rejects schemas it cannot use.
 */
export function parseJsonSchema(text: string): SchemaValidation {
  if (!text.trim()) return { ok: false, error: 'Schema is empty.' }

  let value: unknown
  try {
    value = JSON.parse(text)
  } catch (error) {
    return { ok: false, error: `Invalid JSON: ${errorMessage(error)}` }
  }

  if (!isJsonObject(value)) {
    return { ok: false, error: 'A JSON Schema must be a JSON object.' }
  }
  if (!SCHEMA_KEYWORDS.some((keyword) => keyword in value)) {
    return {
      ok: false,
      error: `Schema needs at least one of: ${SCHEMA_KEYWORDS.join(', ')}.`,
    }
  }
  if ('type' in value && !isValidTypeKeyword(value.type)) {
    return {
      ok: false,
      error: `"type" must be one of ${[...SCHEMA_TYPES].join(', ')} (or an array of them).`,
    }
  }
  if ('properties' in value && !isJsonObject(value.properties)) {
    return { ok: false, error: '"properties" must be an object.' }
  }
  if ('required' in value) {
    const { required } = value
    if (!Array.isArray(required) || !required.every((key) => typeof key === 'string')) {
      return { ok: false, error: '"required" must be an array of property names.' }
    }
  }
  return { ok: true, schema: value }
}

/** Parses model output as JSON. Surfaces the parser's error message when it fails. */
export function parseModelJson(text: string): JsonParseResult {
  try {
    return { ok: true, value: JSON.parse(text) as unknown }
  } catch (error) {
    return { ok: false, error: errorMessage(error) }
  }
}

export function formatJson(value: unknown): string {
  return JSON.stringify(value, null, 2)
}
