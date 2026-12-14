import { splitCompleteSentences } from './speech'

describe('splitCompleteSentences', () => {
  it('returns only sentences followed by whitespace', () => {
    expect(splitCompleteSentences('Hi there. How are')).toEqual({
      sentences: ['Hi there.'],
      next: 10,
    })
  })

  it('does not split a decimal number mid-stream', () => {
    expect(splitCompleteSentences('It costs 3.').sentences).toEqual([])
    expect(splitCompleteSentences('It costs 3.5 euros. Ok').sentences).toEqual([
      'It costs 3.5 euros.',
    ])
  })

  it('continues from a previous position', () => {
    const text = 'One. Two! Three? Four'
    const first = splitCompleteSentences(text)
    expect(first.sentences).toEqual(['One.', 'Two!', 'Three?'])
    expect(splitCompleteSentences(`${text} five. `, first.next).sentences).toEqual(['Four five.'])
  })

  it('keeps closing quotes and brackets with their sentence', () => {
    expect(splitCompleteSentences('He said "yes." Then left').sentences).toEqual(['He said "yes."'])
  })

  it('splits on CJK terminators and newlines without trailing spaces', () => {
    expect(splitCompleteSentences('こんにちは。元気ですか').sentences).toEqual(['こんにちは。'])
    expect(splitCompleteSentences('Line one\nLine two').sentences).toEqual(['Line one'])
  })
})
