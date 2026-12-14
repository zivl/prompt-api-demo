/** Compact, human-readable summaries of API options and prompts for the API log. */

type SummarizableOptions = LanguageModelCreateOptions & LanguageModelPromptOptions

function describeExpected(list: LanguageModelExpected[]): string {
  return list
    .map(({ type, languages }) => (languages?.length ? `${type}[${languages.join(',')}]` : type))
    .join('+')
}

export function summarizeOptions(options: SummarizableOptions = {}): string {
  const parts: string[] = []
  if (options.expectedInputs?.length) parts.push(`inputs=${describeExpected(options.expectedInputs)}`)
  if (options.expectedOutputs?.length)
    parts.push(`outputs=${describeExpected(options.expectedOutputs)}`)
  if (options.samplingMode) parts.push(`samplingMode=${options.samplingMode}`)
  if (options.initialPrompts) parts.push(`initialPrompts=${options.initialPrompts.length}`)
  if (options.responseConstraint) parts.push('responseConstraint=schema')
  if (options.omitResponseConstraintInput) parts.push('omitResponseConstraintInput')
  if (options.monitor) parts.push('monitor')
  if (options.signal) parts.push('signal')
  return parts.length ? parts.join(' ') : '(no options)'
}

function truncate(text: string, max = 40): string {
  const singleLine = text.replace(/\s+/g, ' ').trim()
  return singleLine.length > max ? `${singleLine.slice(0, max - 1)}…` : singleLine
}

function describeMessage(message: LanguageModelMessage): string {
  const parts =
    typeof message.content === 'string'
      ? ['text']
      : message.content.map((part) => part.type)
  return `${message.role}(${parts.join('+')})${message.prefix ? '[prefix]' : ''}`
}

export function summarizePrompt(input: LanguageModelPrompt): string {
  if (typeof input === 'string') return `"${truncate(input)}" (${input.length} chars)`
  return `${input.length} message${input.length === 1 ? '' : 's'}: ${input.map(describeMessage).join(', ')}`
}
