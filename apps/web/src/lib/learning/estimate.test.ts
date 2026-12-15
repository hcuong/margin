import { describe, expect, it } from 'vitest'
import { estimateMinutes } from './estimate'

describe('estimateMinutes', () => {
  it('allows 10 s a review and 30 s a new card, rounded up', () => {
    expect(estimateMinutes(0, 0)).toBe(0)
    expect(estimateMinutes(1, 0)).toBe(1)
    expect(estimateMinutes(12, 10)).toBe(7)
    expect(estimateMinutes(6, 0)).toBe(1)
  })
})
