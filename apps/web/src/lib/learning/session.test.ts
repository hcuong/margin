import { describe, expect, it } from 'vitest'
import {
  MAX_REVIEWS,
  answer,
  counts,
  remaining,
  startSession,
  summarize,
} from './session'

const never = () => 1
const always = () => 0
const steps = (s: ReturnType<typeof startSession>) =>
  s.queue.map((step) => `${step.cardId}:${step.kind}`)

describe('startSession', () => {
  it('puts due reviews first, then new words', () => {
    expect(steps(startSession(['r1', 'r2'], ['n1'], never))).toEqual([
      'r1:review',
      'r2:review',
      'n1:new',
    ])
  })
  it('takes at most 100 reviews', () => {
    const due = Array.from({ length: 150 }, (_, i) => `r${i}`)
    const session = startSession(due, ['n1'], never)
    expect(MAX_REVIEWS).toBe(100)
    expect(session.queue).toHaveLength(101)
    expect(session.queue.at(-1)?.cardId).toBe('n1')
  })
  it('makes about 1 in 10 due reviews a quick check, never new words', () => {
    const rolls = [0.05, 0.1, 0.9]
    const session = startSession(
      ['r1', 'r2', 'r3'],
      ['n1'],
      () => rolls.shift() ?? 0,
    )
    expect(steps(session)).toEqual([
      'r1:check',
      'r2:review',
      'r3:review',
      'n1:new',
    ])
  })
})

describe('answer', () => {
  it('brings a card back after three others on Again', () => {
    let s = startSession(['r1', 'r2', 'r3', 'r4', 'r5'], [], never)
    s = answer(s, 'again')
    expect(steps(s)).toEqual([
      'r2:review',
      'r3:review',
      'r4:review',
      'r1:learning',
      'r5:review',
    ])
  })
  it('puts a repeat last near the end', () => {
    const s = answer(startSession(['r1', 'r2'], [], never), 'again')
    expect(steps(s)).toEqual(['r2:review', 'r1:learning'])
  })
  it('drops a card on Good', () => {
    const s = answer(startSession(['r1', 'r2'], [], never), 'good')
    expect(steps(s)).toEqual(['r2:review'])
  })
  it('does not count Again on the first look at a new word', () => {
    let s = startSession([], ['n1'], never)
    expect(counts(s.queue[0], 'again')).toBe(false)
    s = answer(s, 'again')
    expect(steps(s)).toEqual(['n1:learning'])
    expect(s.answers).toEqual([])
    // From the second look on, it counts.
    expect(counts(s.queue[0], 'again')).toBe(true)
    s = answer(s, 'again')
    s = answer(s, 'good')
    expect(s.queue).toEqual([])
    expect(s.answers).toEqual([
      { cardId: 'n1', grade: 'again' },
      { cardId: 'n1', grade: 'good' },
    ])
  })
  it('counts Good on the first look: they knew it already', () => {
    const s = answer(startSession([], ['n1'], never), 'good')
    expect(s.queue).toEqual([])
    expect(s.answers).toEqual([{ cardId: 'n1', grade: 'good' }])
  })
  it('brings a missed quick check back as a normal card', () => {
    const s = answer(startSession(['r1'], [], always), 'again')
    expect(steps(s)).toEqual(['r1:learning'])
    expect(s.answers).toEqual([{ cardId: 'r1', grade: 'again' }])
  })
  it('refuses to go past the end', () => {
    expect(() => answer(startSession([], []), 'good')).toThrow()
  })
})

describe('remaining', () => {
  it('counts what is left, with quick checks as reviews', () => {
    let s = startSession(['r1', 'r2'], ['n1'], always)
    expect(remaining(s)).toEqual({ new: 1, learning: 0, review: 2 })
    s = answer(s, 'again')
    expect(remaining(s)).toEqual({ new: 1, learning: 1, review: 1 })
  })
})

describe('summarize', () => {
  it('keeps new words apart and leaves out their first look', () => {
    let s = startSession(['r1', 'r2'], ['n1', 'n2'], never)
    s = answer(s, 'again') // r1
    s = answer(s, 'good') // r2
    s = answer(s, 'again') // n1, first look
    s = answer(s, 'good') // n2, known already
    s = answer(s, 'good') // r1
    s = answer(s, 'good') // n1
    expect(s.queue).toEqual([])
    expect(summarize(s)).toEqual({
      reviews: 2,
      remembered: 1,
      newWords: 2,
      missed: ['r1'],
    })
  })
})
