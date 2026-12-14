/**
 * Generative UI: the model writes a self-contained HTML/CSS card for any JSON.
 * The output is untrusted, so it is only ever shown inside a sandboxed iframe
 * (see `previewDocument`).
 */

/** Minified JSON limit, so data plus the generated HTML fit in the context window. */
export const MAX_DATA_CHARS = 4000

export const GENERATIVE_UI_SYSTEM_PROMPT = `You turn JSON data into one self-contained HTML card that presents the data to a person.
Rules:
- Output only HTML. No Markdown, no code fences, no explanations before or after.
- Start with one <style> element, then one root <article class="card">.
- Use only HTML and CSS. No <script>, no event handler attributes, no external fonts, images, stylesheets or links.
- Pick a design that fits what the data is: a flight booking looks like a boarding pass, an event looks like an invitation, a recipe lists ingredients and steps, an order looks like a receipt.
- Make the most important values prominent, group related fields under clear headings, and format dates, times, durations and prices for people. Leave out internal IDs unless people need them.
- Use emoji, gradients and CSS shapes instead of images.
- Scope every CSS rule to .card, keep it responsive with max-width: 640px, and make sure text has enough contrast.`

export interface StylePreset {
  id: string
  label: string
  /** Added to the prompt; empty lets the model choose. */
  hint: string
}

export const STYLE_PRESETS: readonly StylePreset[] = [
  { id: 'auto', label: 'Let the model choose', hint: '' },
  {
    id: 'minimal',
    label: 'Clean and minimal',
    hint: 'clean and minimal, lots of white space, one accent color',
  },
  {
    id: 'bold',
    label: 'Bold and colorful',
    hint: 'bold and colorful, vivid gradients, large type',
  },
  { id: 'dark', label: 'Dark', hint: 'dark background with light text and a neon accent' },
  { id: 'retro', label: 'Retro', hint: 'retro 1970s poster, warm colors, rounded shapes' },
]

export interface DataSample {
  id: string
  label: string
  data: unknown
}

export const DATA_SAMPLES: readonly DataSample[] = [
  {
    id: 'flight',
    label: 'Flight booking',
    data: {
      bookingReference: 'K7Q2ZP',
      status: 'Confirmed',
      passenger: { name: 'Alex Rivera', seat: '14A', cabin: 'Economy', frequentFlyer: 'Silver' },
      flight: {
        number: 'SK 315',
        from: { code: 'TLV', city: 'Tel Aviv', terminal: '3' },
        to: { code: 'LIS', city: 'Lisbon', terminal: '1' },
        departure: '2027-03-14T06:40:00+02:00',
        arrival: '2027-03-14T10:15:00+00:00',
        durationMinutes: 335,
        aircraft: 'A320neo',
        gate: 'B7',
        boardingTime: '2027-03-14T06:00:00+02:00',
      },
      baggage: { cabin: '1 × 8 kg', checked: '1 × 23 kg' },
      total: { amount: 412.5, currency: 'EUR' },
    },
  },
  {
    id: 'party',
    label: 'Party',
    data: {
      event: 'Rooftop Summer Party',
      hosts: ['Jordan', 'Sam'],
      date: '2027-07-10',
      startTime: '20:00',
      endTime: '02:00',
      venue: { name: 'The Glasshouse Rooftop', address: '12 Harbor Street, floor 9' },
      dressCode: 'White and gold',
      music: ['House', 'Disco', 'Afrobeats'],
      lineup: [
        { time: '20:00', act: 'Sunset warm-up' },
        { time: '22:30', act: 'DJ Nova' },
        { time: '00:30', act: 'Midnight disco set' },
      ],
      included: ['Welcome cocktail', 'Photo booth', 'Late-night tacos'],
      rsvp: { deadline: '2027-07-01', confirmed: 86, capacity: 120 },
      ticket: { amount: 25, currency: 'USD' },
    },
  },
  {
    id: 'recipe',
    label: 'Recipe',
    data: {
      title: 'Shakshuka',
      servings: 4,
      prepMinutes: 10,
      cookMinutes: 25,
      difficulty: 'Easy',
      tags: ['vegetarian', 'brunch', 'one pan'],
      ingredients: [
        { item: 'Olive oil', amount: '2 tbsp' },
        { item: 'Onion, diced', amount: '1' },
        { item: 'Red pepper, sliced', amount: '1' },
        { item: 'Garlic cloves', amount: '3' },
        { item: 'Crushed tomatoes', amount: '800 g' },
        { item: 'Eggs', amount: '6' },
        { item: 'Cumin and paprika', amount: '1 tsp each' },
      ],
      steps: [
        'Soften the onion and pepper in the oil.',
        'Add garlic and spices, then the tomatoes; simmer 10 minutes.',
        'Make wells, crack in the eggs, cover and cook until set.',
        'Finish with parsley and serve with bread.',
      ],
    },
  },
]

export function sampleText(sample: DataSample): string {
  return JSON.stringify(sample.data, null, 2)
}

export type PreparedData =
  | { ok: true; minified: string }
  | { ok: false; reason: 'empty' | 'invalid' | 'too-long'; message: string }

/** Generation needs real data: the input must parse and stay under the size limit. */
export function prepareData(text: string): PreparedData {
  if (!text.trim()) return { ok: false, reason: 'empty', message: 'Paste or upload some JSON.' }
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    return { ok: false, reason: 'invalid', message: `Not valid JSON: ${detail}` }
  }
  const minified = JSON.stringify(value)
  if (minified.length > MAX_DATA_CHARS) {
    return {
      ok: false,
      reason: 'too-long',
      message: `Too large: ${minified.length.toLocaleString()} characters when minified (limit ${MAX_DATA_CHARS.toLocaleString()}).`,
    }
  }
  return { ok: true, minified }
}

export function buildGenerationPrompt(
  minifiedJson: string,
  styleHint: string,
  extra: string,
): string {
  const instructions = [
    styleHint && `Visual style: ${styleHint}.`,
    extra.trim() && `Extra instructions: ${extra.trim()}`,
    'Write the HTML card now.',
  ].filter((line): line is string => Boolean(line))
  return ['Data (JSON):', minifiedJson, '', ...instructions].join('\n')
}

/**
 * Pulls the HTML out of a (possibly partial) reply: drops Markdown code
 * fences and any prose before the first tag.
 */
export function extractHtml(reply: string): string {
  let text = reply.replace(/^\s*```[a-zA-Z]*[^\S\n]*\n?/, '').replace(/\n?```\s*$/, '')
  const start = text.indexOf('<')
  if (start === -1) return ''
  text = text.slice(start)
  const fence = text.indexOf('```')
  return (fence === -1 ? text : text.slice(0, fence)).trim()
}

/**
 * Content Security Policy for the preview: inline styles and data: images
 * only. Nothing can be fetched, so generated markup cannot load trackers.
 */
export const PREVIEW_CSP =
  "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; form-action 'none'"

/**
 * Wraps generated HTML in a document for `<iframe sandbox srcdoc>`. The empty
 * sandbox already blocks scripts, forms, popups and same-origin access; the
 * CSP blocks network requests; links are made inert.
 */
export function previewDocument(html: string, colorScheme: 'light' | 'dark'): string {
  const background = colorScheme === 'dark' ? '#121212' : '#f5f5f7'
  return `<!doctype html>
<html>
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="${PREVIEW_CSP}">
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
  html { color-scheme: ${colorScheme}; }
  body { margin: 0; padding: 24px 16px; min-height: 100vh; box-sizing: border-box; background: ${background};
    font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; display: flex; justify-content: center; align-items: flex-start; }
  a { pointer-events: none; }
</style>
</head>
<body>
${html}
</body>
</html>`
}
