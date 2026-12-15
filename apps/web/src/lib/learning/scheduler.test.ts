import { describe, expect, it } from 'vitest'
import { AGAIN, GOOD, review } from './scheduler'

const DAY = 24 * 60 * 60 * 1000
const now = new Date('2026-12-15T10:00:00Z').getTime()

describe('review', () => {
  it('schedules a new card in whole days', async () => {
    const state = await review('guid-1', null, GOOD, now)
    expect(state.due).toBeGreaterThanOrEqual(now + DAY)
    expect((state.due - now) % DAY).toBe(0)
    expect(state.reps).toBe(1)
    expect(state.lastReview).toBe(now)
  })
  it('brings a missed new card back tomorrow, not in minutes', async () => {
    const state = await review('guid-1', null, AGAIN, now)
    expect(state.due).toBe(now + DAY)
  })
  it('counts Again then Good on the same day as two reps', async () => {
    const missed = await review('guid-1', null, AGAIN, now)
    const later = await review('guid-1', missed, GOOD, now + 60_000)
    expect(later.reps).toBe(2)
    expect(later.due).toBeGreaterThan(now)
  })
  it('makes intervals grow with Good and shrink with a lapse', async () => {
    let state = await review('guid-1', null, GOOD, now)
    const first = state.scheduledDays
    state = await review('guid-1', state, GOOD, state.due)
    expect(state.scheduledDays).toBeGreaterThan(first)
    const before = state.scheduledDays
    state = await review('guid-1', state, AGAIN, state.due)
    expect(state.lapses).toBe(1)
    expect(state.scheduledDays).toBeLessThan(before)
  })
})
