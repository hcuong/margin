import { describe, expect, it } from 'vitest'
import { hintFor, splitAt } from './cloze'

describe('splitAt', () => {
  it('splits a text around the first occurrence of a part', () => {
    expect(splitAt('We arrived at noon, arrived late.', 'arrived')).toEqual({
      before: 'We ',
      part: 'arrived',
      after: ' at noon, arrived late.',
    })
  })

  it('handles the part at either end', () => {
    expect(splitAt('afraid of dogs', 'afraid')).toEqual({
      before: '',
      part: 'afraid',
      after: ' of dogs',
    })
    expect(splitAt('I am afraid', 'afraid')).toMatchObject({ after: '' })
  })

  it('is null when the part is missing or empty', () => {
    expect(splitAt('I am scared', 'afraid')).toBeNull()
    expect(splitAt('I am scared', null)).toBeNull()
    expect(splitAt('I am scared', '')).toBeNull()
  })

  it('matches case exactly', () => {
    expect(splitAt('Afraid? No.', 'afraid')).toBeNull()
  })
})

describe('hintFor', () => {
  // Kept on one line with no-break spaces.
  const hint = (word: string) => hintFor(word).replace(/\u00a0/g, ' ')
  it('shows the first and last letters', () => {
    expect(hint('attack')).toBe('a _ _ _ _ k')
    expect(hint('able')).toBe('a _ _ e')
  })
  it('shows only the first letter of a short word', () => {
    expect(hint('age')).toBe('a _ _')
    expect(hint('go')).toBe('g _')
  })
  it('hints each word of a phrase', () => {
    expect(hint('give up')).toBe('g _ _ e   u _')
  })
  it('keeps marks that are not letters', () => {
    expect(hint('well-known')).toBe('w _ _ _ - _ _ _ _ n')
  })
  it('counts an accented letter once', () => {
    expect(hint('e\u0301cole')).toBe('e\u0301 _ _ _ e')
  })
})
