import { describe, expect, it } from 'vitest'
import {
  JOIN_CODE_ALPHABET,
  makeTemporaryPassword,
  formatJoinCode,
  makeJoinCode,
  readJoinCode,
} from './codes'

describe('makeJoinCode', () => {
  it('makes 8 characters with no look-alikes', () => {
    for (let i = 0; i < 200; i++) {
      const code = makeJoinCode()
      expect(code).toMatch(/^[A-Z2-9]{8}$/)
      expect(code).not.toMatch(/[01OIL]/)
    }
    expect(JOIN_CODE_ALPHABET).toHaveLength(31)
  })
  it('varies', () => {
    expect(new Set(Array.from({ length: 50 }, makeJoinCode)).size).toBe(50)
  })
})

describe('formatJoinCode', () => {
  it('puts a dash in the middle', () => {
    expect(formatJoinCode('ABCDEFGH')).toBe('ABCD-EFGH')
  })
})

describe('makeTemporaryPassword', () => {
  it('is easy to read out and long enough', () => {
    expect(makeTemporaryPassword()).toMatch(/^[a-z2-9]{4}-[a-z2-9]{4}$/)
  })
})

describe('readJoinCode', () => {
  it('ignores case, spaces and dashes', () => {
    expect(readJoinCode(' abcd-efgh ')).toBe('ABCDEFGH')
    expect(readJoinCode('ab cd ef gh')).toBe('ABCDEFGH')
  })
  it('refuses wrong lengths and characters', () => {
    expect(readJoinCode('ABCDEFG')).toBeNull()
    expect(readJoinCode('ABCDEFGHJ')).toBeNull()
    expect(readJoinCode('ABCDEFG0')).toBeNull()
    expect(readJoinCode('')).toBeNull()
  })
})
