/**
 * Sentence boundaries for speaking a streamed reply as it arrives. A Latin
 * terminator only counts once whitespace follows it, so "3." in "3.5" is not
 * split mid-stream. CJK terminators and newlines end a sentence immediately.
 */
const BOUNDARY = /[.!?]+["')\]]*\s+|[。！？]+|\n+/g

export interface SentenceSplit {
  /** Complete sentences found after `from`, trimmed. */
  sentences: string[]
  /** Index just past the last complete sentence; pass it as `from` next time. */
  next: number
}

export function splitCompleteSentences(text: string, from = 0): SentenceSplit {
  const boundary = new RegExp(BOUNDARY.source, 'g')
  boundary.lastIndex = from
  const sentences: string[] = []
  let next = from
  for (let match = boundary.exec(text); match; match = boundary.exec(text)) {
    const end = match.index + match[0].length
    const sentence = text.slice(next, end).trim()
    if (sentence) sentences.push(sentence)
    next = end
  }
  return { sentences, next }
}
