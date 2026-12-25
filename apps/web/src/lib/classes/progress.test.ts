// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { drizzle } from 'drizzle-orm/d1'
import { createTestEnv } from '#/lib/testing/cf-env'
import { cards, courses, reviews, users } from '#/lib/db/schema'
import { classProgress } from './progress'
import { createClass, joinClass, removeStudent } from './queries'

const TODAY = '2026-12-25'

let env: Awaited<ReturnType<typeof createTestEnv>>
let db: D1Database
let classId: string
let reviewCount = 0

/** A student's saved answers to `cardIds` on `day`. */
async function studied(
  userId: string,
  day: string,
  cardIds: string[],
  courseId = 'c',
) {
  for (const cardId of cardIds) {
    reviewCount++
    await drizzle(db)
      .insert(reviews)
      .values({
        id: `r${reviewCount}`,
        userId,
        courseId,
        cardId,
        reviewedAt: Date.parse(`${day}T10:00:00Z`),
        day,
        rating: 3,
        durationMs: 1000,
      })
  }
}

const progress = () =>
  classProgress(db, { classId, courseId: 'c', today: TODAY })

async function progressOf(userId: string) {
  const found = (await progress()).find((s) => s.userId === userId)
  if (!found) throw new Error(`${userId} is not in the class`)
  return found
}

beforeEach(async () => {
  reviewCount = 0
  env = await createTestEnv()
  db = env.env.DB
  const orm = drizzle(db)
  await orm.insert(users).values([
    { id: 't', name: 'Ms. Lan', email: 'lan@example.com', role: 'teacher' },
    ...['An', 'Bình', 'Chi', 'Dũng'].map((name, i) => ({
      id: `s${i}`,
      name,
      email: `s${i}@students.invalid`,
      username: `s${i}`,
      role: 'student',
    })),
  ])
  for (const id of ['c', 'other']) {
    await orm.insert(courses).values({
      id,
      title: id,
      language: 'en',
      license: 'ours',
      testOnly: false,
      format: 1,
      importedAt: 1,
    })
    for (const cardId of ['a', 'b', 'd']) {
      await orm.insert(cards).values({
        courseId: id,
        id: cardId,
        position: 0,
        word: cardId,
        meaning: cardId,
        example: cardId,
        exampleWord: cardId,
        updatedAt: 1,
      })
    }
  }
  const made = await createClass(db, {
    teacherId: 't',
    name: '10A1 English',
    courseId: 'c',
    now: 1,
  })
  classId = made.id
  for (const userId of ['s0', 's1', 's2']) {
    await joinClass(db, { classId, userId, now: 5 })
  }
})
afterEach(async () => {
  await env.dispose()
})

describe('classProgress', () => {
  it('has every student, even with no answers yet', async () => {
    const all = await progress()
    expect(all.map((s) => s.name)).toEqual(['An', 'Bình', 'Chi'])
    expect(all[0]).toMatchObject({
      username: 's0',
      joinedAt: 5,
      cards: 0,
      lastDay: null,
    })
    expect(all[0].days).toHaveLength(7)
    expect(all[0].days.some((d) => d.studied)).toBe(false)
  })
  it('marks the last 7 days, and counts a card once a day', async () => {
    await studied('s0', '2026-12-18', ['a', 'b'])
    await studied('s0', '2026-12-19', ['a'])
    await studied('s0', TODAY, ['a', 'a', 'b'])
    const an = await progressOf('s0')
    expect(an.days.filter((d) => d.studied).map((d) => d.day)).toEqual([
      '2026-12-19',
      TODAY,
    ])
    expect(an.cards).toBe(3)
    expect(an.lastDay).toBe(TODAY)
  })
  it('knows the last day even when it was long ago', async () => {
    await studied('s0', '2026-10-01', ['a'])
    await studied('s0', '2026-11-02', ['a'])
    expect(await progressOf('s0')).toMatchObject({
      cards: 0,
      lastDay: '2026-11-02',
    })
  })
  it('leaves out other courses and people not in the class', async () => {
    await studied('s0', TODAY, ['a'], 'other')
    await studied('s3', TODAY, ['a'])
    await studied('s1', TODAY, ['a'])
    await removeStudent(db, classId, 's1')
    const all = await progress()
    expect(all.map((s) => s.userId)).toEqual(['s0', 's2'])
    expect(all.map((s) => s.lastDay)).toEqual([null, null])
  })
  it('puts students who have stopped first', async () => {
    await joinClass(db, { classId, userId: 's3', now: 5 })
    // An: 2 days. Bình: never. Chi: long ago. Dũng: 1 day.
    await studied('s0', '2026-12-20', ['a'])
    await studied('s0', '2026-12-21', ['a'])
    await studied('s2', '2026-12-01', ['a'])
    await studied('s3', TODAY, ['a', 'b', 'd'])
    expect((await progress()).map((s) => s.name)).toEqual([
      'Bình',
      'Chi',
      'Dũng',
      'An',
    ])
  })
  it('treats a day ahead of the teacher’s as today', async () => {
    await studied('s0', '2026-12-26', ['a'])
    expect((await progressOf('s0')).lastDay).toBe(TODAY)
  })
})
