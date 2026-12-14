export type DiffSegment =
  | { type: 'same'; text: string }
  | { type: 'removed'; text: string }
  | { type: 'added'; text: string }

/** Words and the whitespace between them, so joining the tokens restores the text. */
function tokenize(text: string): string[] {
  return text.split(/(\s+)/).filter((token) => token !== '')
}

/** Longest common subsequence table, filled from the end. */
function lcsTable(a: readonly string[], b: readonly string[]): number[][] {
  const table = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i--) {
    const row = table[i] as number[]
    const below = table[i + 1] as number[]
    for (let j = b.length - 1; j >= 0; j--) {
      row[j] =
        a[i] === b[j]
          ? (below[j + 1] as number) + 1
          : Math.max(below[j] as number, row[j + 1] as number)
    }
  }
  return table
}

function push(segments: DiffSegment[], type: DiffSegment['type'], text: string) {
  const last = segments.at(-1)
  if (last?.type === type) last.text += text
  else segments.push({ type, text })
}

/**
 * Word-level diff of `before` and `after`. Adjacent tokens of the same kind
 * are merged, so "teh" → "the" yields one removed and one added segment.
 */
export function diffWords(before: string, after: string): DiffSegment[] {
  const a = tokenize(before)
  const b = tokenize(after)
  const table = lcsTable(a, b)
  const segments: DiffSegment[] = []
  let i = 0
  let j = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      push(segments, 'same', a[i] as string)
      i++
      j++
    } else if ((table[i + 1]?.[j] ?? 0) >= (table[i]?.[j + 1] ?? 0)) {
      push(segments, 'removed', a[i++] as string)
    } else {
      push(segments, 'added', b[j++] as string)
    }
  }
  while (i < a.length) push(segments, 'removed', a[i++] as string)
  while (j < b.length) push(segments, 'added', b[j++] as string)
  return segments
}
