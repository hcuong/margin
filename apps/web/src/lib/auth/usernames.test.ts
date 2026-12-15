import { describe, expect, it } from 'vitest'
import {
  isUsername,
  normalizeUsername,
  placeholderEmail,
  suggestUsername,
} from './usernames'

describe('normalizeUsername', () => {
  it('lowercases and trims', () => {
    expect(normalizeUsername('  Minh.Nguyen ')).toBe('minh.nguyen')
  })
})

describe('isUsername', () => {
  it('takes 3–30 of a–z, 0–9, . and _, starting with a letter or digit', () => {
    for (const ok of ['minh', 'minh.nguyen', 'm_2', '10a1', 'a'.repeat(30)]) {
      expect(isUsername(ok)).toBe(true)
    }
    for (const bad of [
      'mi',
      'a'.repeat(31),
      '.minh',
      '_minh',
      'minh nguyen',
      'minh@x',
      'Minh',
      'nguyễn',
      '',
    ]) {
      expect(isUsername(bad)).toBe(false)
    }
  })
})

describe('placeholderEmail', () => {
  it('uses the reserved .invalid domain', () => {
    expect(placeholderEmail('minh')).toBe('minh@students.invalid')
  })
})

describe('suggestUsername', () => {
  it('adds the first free number', () => {
    expect(suggestUsername('minh', new Set(['minh']))).toBe('minh2')
    expect(suggestUsername('minh', new Set(['minh', 'minh2']))).toBe('minh3')
  })
  it('keeps the suggestion within 30 characters', () => {
    const long = 'a'.repeat(30)
    const suggestion = suggestUsername(long, new Set([long]))
    expect(suggestion).toHaveLength(30)
    expect(isUsername(suggestion)).toBe(true)
  })
})
