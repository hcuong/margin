import { describe, expect, it } from 'vitest'
import { compareAnswer } from './compare'

/** Two rows, "." for a gap, and "^" under the letters that differ. */
const rows = (typed: string, accepted: string[]) => {
  const { columns } = compareAnswer(typed, accepted)
  return [
    columns.map((c) => c.typed ?? '.').join(''),
    columns.map((c) => c.right ?? '.').join(''),
    columns.map((c) => (c.same ? ' ' : '^')).join(''),
  ]
}

describe('compareAnswer', () => {
  it('lines up two different words', () => {
    expect(rows('agreee', ['afraid'])).toEqual(['agreee', 'afraid', ' ^ ^^^'])
  })
  it('leaves a gap for a missing letter', () => {
    const [typed, right, marks] = rows('arive', ['arrive'])
    expect(typed.replace('.', '')).toBe('arive')
    expect(typed).toHaveLength(6)
    expect(right).toBe('arrive')
    expect(marks.trim()).toBe('^')
  })
  it('leaves a gap for an extra letter', () => {
    const [typed, right, marks] = rows('harmm', ['harm'])
    expect(typed).toBe('harmm')
    expect(right.replace('.', '')).toBe('harm')
    expect(marks.trim()).toBe('^')
  })
  it('ignores case, spacing and curly quotes, as grading does', () => {
    expect(rows(' Giv  Up', ['give up'])).toEqual([
      'Giv. Up',
      'give up',
      '   ^   ',
    ])
    expect(rows('don’', ["don't"])[2]).toBe('    ^')
  })
  it('compares with the closest accepted form', () => {
    expect(
      compareAnswer('arived', ['arrive', 'arrives', 'arrived']).right,
    ).toBe('arrived')
  })
  it('prefers the word itself when two forms are as close', () => {
    expect(compareAnswer('arriv', ['arrive', 'arrival']).right).toBe('arrive')
  })
  it('uses the word itself when nothing is close', () => {
    expect(compareAnswer('buses', ['arrive', 'arrives']).right).toBe('arrive')
  })
  it('treats an accented letter as one letter', () => {
    expect(rows('cafe\u0301s', ['caf\u00e9'])).toEqual([
      'cafés',
      'café.',
      '    ^',
    ])
  })
})
