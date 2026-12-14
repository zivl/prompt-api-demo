import { diffWords } from './wordDiff'

describe('diffWords', () => {
  it('marks a replaced word as removed then added', () => {
    expect(diffWords('Teh fox', 'The fox')).toEqual([
      { type: 'removed', text: 'Teh' },
      { type: 'added', text: 'The' },
      { type: 'same', text: ' fox' },
    ])
  })

  it('returns one unchanged segment for identical text', () => {
    expect(diffWords('All good here.', 'All good here.')).toEqual([
      { type: 'same', text: 'All good here.' },
    ])
  })

  it('handles insertions, deletions and empty input', () => {
    expect(diffWords('a c', 'a b c')).toEqual([
      { type: 'same', text: 'a ' },
      { type: 'added', text: 'b ' },
      { type: 'same', text: 'c' },
    ])
    expect(diffWords('a b c', 'a c')).toEqual([
      { type: 'same', text: 'a ' },
      { type: 'removed', text: 'b ' },
      { type: 'same', text: 'c' },
    ])
    expect(diffWords('', 'new')).toEqual([{ type: 'added', text: 'new' }])
    expect(diffWords('old', '')).toEqual([{ type: 'removed', text: 'old' }])
  })

  it('reassembles both texts from the segments', () => {
    const before = 'Its a beautifull day,\nand I recieved it.'
    const after = "It's a beautiful day,\nand I received it."
    const segments = diffWords(before, after)
    const join = (keep: 'removed' | 'added') =>
      segments
        .filter((segment) => segment.type === 'same' || segment.type === keep)
        .map((segment) => segment.text)
        .join('')
    expect(join('removed')).toBe(before)
    expect(join('added')).toBe(after)
  })
})
