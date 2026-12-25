// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { and, eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import { createTestEnv } from '#/lib/testing/cf-env'
import { cardStates, cards, courses, reviews, users } from '#/lib/db/schema'

const course = {
  id: 'demo',
  title: 'Demo course',
  language: 'en',
  translation: null,
  license: 'test-only',
  testOnly: true,
  format: 1,
  importedAt: 1_700_000_000_000,
}

const card = {
  courseId: 'demo',
  id: 'guid-1',
  position: 0,
  word: 'cat',
  meaning: 'a small animal',
  example: 'The cat sat.',
  exampleWord: 'cat',
  updatedAt: 1_700_000_000_000,
}

describe('schema', () => {
  let env: Awaited<ReturnType<typeof createTestEnv>>

  beforeAll(async () => {
    env = await createTestEnv()
  })
  afterAll(async () => {
    await env.dispose()
  })

  it('stores a course and a card and reads them back', async () => {
    const db = drizzle(env.env.DB)
    await db.insert(courses).values(course)
    await db.insert(cards).values(card)

    const [savedCourse] = await db.select().from(courses)
    expect(savedCourse).toEqual(course)

    const [savedCard] = await db
      .select()
      .from(cards)
      .where(and(eq(cards.courseId, 'demo'), eq(cards.id, 'guid-1')))
    expect(savedCard).toEqual({
      ...card,
      meaningWord: null,
      translation: null,
      ipa: null,
      wordAudio: null,
      meaningAudio: null,
      exampleAudio: null,
      image: null,
      hidden: false,
    })
  })

  it('rejects a second card with the same course and id', async () => {
    const db = drizzle(env.env.DB)
    const error = await db
      .insert(cards)
      .values(card)
      .then(
        () => undefined,
        (e: unknown) => e as Error,
      )
    expect(String(error?.cause)).toMatch(/UNIQUE constraint failed/)
  })

  it('has the auth tables', async () => {
    const { results } = await env.env.DB.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table'",
    ).all<{ name: string }>()
    const names = results.map((row) => row.name)
    for (const table of [
      'users',
      'sessions',
      'accounts',
      'verifications',
      'rate_limits',
    ]) {
      expect(names).toContain(table)
    }
  })

  it('stores a card state and a review and reads them back', async () => {
    const db = drizzle(env.env.DB)
    await db.insert(users).values({ id: 'u1', name: 'Ada', email: 'a@x.test' })
    const state = {
      userId: 'u1',
      courseId: 'demo',
      cardId: 'guid-1',
      due: 1_700_086_400_000,
      stability: 2.3,
      difficulty: 6.4,
      state: 2,
      status: 'review',
      scheduledDays: 1,
      learningStep: 0,
      reps: 1,
      lapses: 0,
      lastReview: 1_700_000_000_000,
      firstDay: '2023-11-14',
    }
    await db.insert(cardStates).values(state)
    expect(await db.select().from(cardStates)).toEqual([state])

    const review = {
      id: 'r1',
      userId: 'u1',
      courseId: 'demo',
      cardId: 'guid-1',
      reviewedAt: 1_700_000_000_000,
      day: '2023-11-14',
      rating: 3,
      answer: 'cat',
      quickCheck: false,
      durationMs: 4200,
    }
    await db.insert(reviews).values(review)
    expect(await db.select().from(reviews)).toEqual([review])
  })
})
