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
  it('gives the first letter', () => {
    expect(hintFor('arrived')).toBe('a…')
    expect(hintFor('Éclair')).toBe('É…')
  })

  it('keeps a whole emoji or accented letter together', () => {
    expect(hintFor('école')).toBe('é…')
  })
})
