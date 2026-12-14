import type { JsonObject } from '../../lib/jsonSchema'

/** Longer texts are refused before prompting, to stay well inside the context window. */
export const MAX_SPELLCHECK_CHARS = 4000

export const SPELLCHECK_SAMPLE =
  "Teh quick brown fox jumpd over the lazy dog. Its a beautifull day, and I recieved you're message this morning."

export const SPELLCHECK_SCHEMA = {
  type: 'object',
  properties: {
    corrected: { type: 'string' },
    corrections: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          original: { type: 'string' },
          suggestion: { type: 'string' },
          reason: { type: 'string' },
        },
        required: ['original', 'suggestion', 'reason'],
      },
    },
  },
  required: ['corrected', 'corrections'],
} as const satisfies JsonObject

export interface SpellCorrection {
  original: string
  suggestion: string
  reason: string
}

export interface SpellCheckResult {
  corrected: string
  corrections: SpellCorrection[]
}

export function buildSpellCheckPrompt(text: string, languageLabel: string): string {
  return [
    `Proofread the following ${languageLabel} text for spelling mistakes, typos and wrong word forms (such as "its" for "it's").`,
    'Do not change style, wording or punctuation otherwise.',
    'Return the full corrected text, and one correction for each word you changed, with a short reason.',
    'If there are no mistakes, return the text unchanged and an empty list.',
    '',
    'Text:',
    text,
  ].join('\n')
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isCorrection(value: unknown): value is SpellCorrection {
  return (
    isRecord(value) &&
    typeof value.original === 'string' &&
    typeof value.suggestion === 'string' &&
    typeof value.reason === 'string'
  )
}

/**
 * Checks the model's JSON against the expected shape. Corrections that do not
 * change anything are dropped. Returns null when the shape is wrong.
 */
export function toSpellCheckResult(value: unknown): SpellCheckResult | null {
  if (!isRecord(value) || typeof value.corrected !== 'string') return null
  if (!Array.isArray(value.corrections) || !value.corrections.every(isCorrection)) return null
  return {
    corrected: value.corrected,
    corrections: value.corrections.filter(
      (correction) => correction.original.trim() !== correction.suggestion.trim(),
    ),
  }
}
