import { describe, expect, it, vi } from 'vitest'
import { ReviewSaver } from './saver'

const review = (id: string) => ({
  id,
  cardId: 'g0',
  grade: 'good' as const,
  answer: 'word',
  quickCheck: false,
  durationMs: 1000,
})

const settle = () => new Promise((resolve) => setTimeout(resolve, 0))

describe('ReviewSaver', () => {
  it('saves reviews one at a time, in order', async () => {
    const saved: string[] = []
    const saver = new ReviewSaver(async (r) => {
      saved.push(r.id)
    })
    saver.add(review('a'))
    saver.add(review('b'))
    expect(saver.status()).toEqual({ pending: 2, failed: false })
    await settle()
    expect(saved).toEqual(['a', 'b'])
    expect(saver.status()).toEqual({ pending: 0, failed: false })
  })

  it('retries, reports failure after the second try, and recovers', async () => {
    let down = 3
    const save = vi.fn(async () => {
      if (down-- > 0) throw new Error('offline')
    })
    const changes: { pending: number; failed: boolean }[] = []
    const saver = new ReviewSaver(save, {
      retryDelay: () => 0,
      onChange: (status) => changes.push(status),
    })
    saver.add(review('a'))
    for (let i = 0; i < 10; i++) await settle()
    expect(save).toHaveBeenCalledTimes(4)
    expect(changes).toContainEqual({ pending: 1, failed: true })
    expect(saver.status()).toEqual({ pending: 0, failed: false })
  })

  it('stops retrying when closed', async () => {
    const save = vi.fn(async () => {
      throw new Error('offline')
    })
    const saver = new ReviewSaver(save, { retryDelay: () => 0 })
    saver.add(review('a'))
    await settle()
    saver.close()
    const calls = save.mock.calls.length
    for (let i = 0; i < 5; i++) await settle()
    expect(save.mock.calls.length).toBe(calls)
  })

  it('picks up where it left off when opened again', async () => {
    const saved: string[] = []
    const saver = new ReviewSaver(async (r) => {
      saved.push(r.id)
    })
    // React in dev mounts, unmounts and mounts again.
    saver.open()
    saver.close()
    saver.add(review('a'))
    await settle()
    expect(saved).toEqual([])
    saver.open()
    await settle()
    expect(saved).toEqual(['a'])
  })
})
