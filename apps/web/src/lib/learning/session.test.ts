import { describe, expect, it } from 'vitest'
import { MAX_REVIEWS, answer, startSession, summarize } from './session'

const steps = (s: ReturnType<typeof startSession>) =>
  s.queue.map((step) => `${step.cardId}:${step.view}`)

describe('startSession', () => {
  it('puts due reviews first as clozes, then new cards open', () => {
    expect(steps(startSession(['r1', 'r2'], ['n1']))).toEqual([
      'r1:cloze',
      'r2:cloze',
      'n1:open',
    ])
  })
  it('takes at most 100 reviews', () => {
    const due = Array.from({ length: 150 }, (_, i) => `r${i}`)
    const session = startSession(due, ['n1'])
    expect(MAX_REVIEWS).toBe(100)
    expect(session.queue).toHaveLength(101)
    expect(session.queue.at(-1)?.cardId).toBe('n1')
  })
})

describe('answer', () => {
  it('brings a new card back as a cloze after three other steps', () => {
    let s = startSession([], ['n1', 'n2', 'n3', 'n4', 'n5'])
    s = answer(s)
    expect(steps(s)).toEqual([
      'n2:open',
      'n3:open',
      'n4:open',
      'n1:cloze',
      'n5:open',
    ])
  })
  it('brings a missed cloze back after three other steps', () => {
    let s = startSession(['r1', 'r2', 'r3', 'r4', 'r5'], [])
    s = answer(s, 'again')
    expect(steps(s)).toEqual([
      'r2:cloze',
      'r3:cloze',
      'r4:cloze',
      'r1:cloze',
      'r5:cloze',
    ])
  })
  it('puts a repeat last near the end', () => {
    let s = startSession(['r1', 'r2'], [])
    s = answer(s, 'again')
    expect(steps(s)).toEqual(['r2:cloze', 'r1:cloze'])
  })
  it('drops a cloze answered right', () => {
    let s = startSession(['r1', 'r2'], [])
    s = answer(s, 'good')
    expect(steps(s)).toEqual(['r2:cloze'])
  })
  it('keeps a one-card session going until it is right', () => {
    let s = startSession([], ['n1'])
    s = answer(s)
    expect(steps(s)).toEqual(['n1:cloze'])
    s = answer(s, 'again')
    expect(steps(s)).toEqual(['n1:cloze'])
    s = answer(s, 'good')
    expect(s.queue).toEqual([])
  })
  it('needs a grade for a cloze and none for an open card', () => {
    expect(() => answer(startSession(['r1'], []))).toThrow()
    expect(() => answer(startSession([], ['n1']), 'good')).toThrow()
    expect(() => answer(startSession([], []), 'good')).toThrow()
  })
})

describe('summarize', () => {
  it('counts cards, first-time rights and missed cards in order', () => {
    let s = startSession(['r1', 'r2'], ['n1'])
    s = answer(s, 'again') // r1
    s = answer(s, 'good') // r2
    s = answer(s) // n1 open
    s = answer(s, 'good') // r1
    s = answer(s, 'again') // n1
    s = answer(s, 'good') // n1
    expect(s.queue).toEqual([])
    expect(summarize(s)).toEqual({
      cards: 3,
      rightFirstTime: 1,
      missed: ['r1', 'n1'],
    })
  })
})
