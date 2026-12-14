export interface StructuredPreset {
  id: string
  label: string
  description: string
  prompt: string
  schema: Record<string, unknown>
}

const sentiment: StructuredPreset = {
  id: 'sentiment',
  label: 'Sentiment classifier',
  description: 'Pick one label from a fixed set, with a confidence score.',
  prompt:
    'Classify the sentiment of this product review: "The battery lasts all day, but the screen scratches far too easily."',
  schema: {
    type: 'object',
    properties: {
      sentiment: { type: 'string', enum: ['positive', 'neutral', 'negative', 'mixed'] },
      confidence: { type: 'number', minimum: 0, maximum: 1 },
    },
    required: ['sentiment', 'confidence'],
    additionalProperties: false,
  },
}

const entities: StructuredPreset = {
  id: 'entities',
  label: 'Entity extraction',
  description: 'Pull people, organizations and places out of free text.',
  prompt:
    'Extract the people, organizations and places mentioned in: "Ada Lovelace met Charles Babbage in London to present notes on the Analytical Engine to the Royal Society."',
  schema: {
    type: 'object',
    properties: {
      people: { type: 'array', items: { type: 'string' } },
      organizations: { type: 'array', items: { type: 'string' } },
      places: { type: 'array', items: { type: 'string' } },
    },
    required: ['people', 'organizations', 'places'],
    additionalProperties: false,
  },
}

const booleanCheck: StructuredPreset = {
  id: 'boolean',
  label: 'Yes/no check',
  description: 'A bare boolean schema: the reply is exactly true or false.',
  prompt:
    'Is this message about cooking? "Preheat the oven to 200°C and roast the vegetables for 25 minutes."',
  schema: { type: 'boolean' },
}

const formFiller: StructuredPreset = {
  id: 'form',
  label: 'JSON form filler',
  description: 'Fill a contact form from an unstructured email signature.',
  prompt:
    'Fill in the contact form from this email signature: "Best regards, Jordan Rivera, Senior Engineer at Example Corp, +1 555 0100, jordan@example.com"',
  schema: {
    type: 'object',
    properties: {
      name: { type: 'string' },
      jobTitle: { type: 'string' },
      company: { type: 'string' },
      phone: { type: 'string' },
      email: { type: 'string' },
    },
    required: ['name', 'company', 'email'],
    additionalProperties: false,
  },
}

export const DEFAULT_PRESET = sentiment

export const PRESETS: readonly StructuredPreset[] = [sentiment, entities, booleanCheck, formFiller]
