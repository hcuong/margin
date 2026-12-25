// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { and, eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import { createTestEnv } from '#/lib/testing/cf-env'
import {
  cardStates,
  cards,
  classMembers,
  classes,
  courses,
  reviews,
  users,
} from '#/lib/db/schema'
import { canStudy } from './access'
import {
  getSessionCards,
  getStudyCourse,
  getToday,
  saveReview,
} from './queries'
import { newPerDay, setNewPerDay } from './settings'

const DAY = 24 * 60 * 60 * 1000
const NOW = Date.parse('2026-12-15T10:00:00Z')
const timeZone = 'UTC'

let env: Awaited<ReturnType<typeof createTestEnv>>
let db: D1Database

async function addCourse(id: string, count: number, hidden: number[] = []) {
  const orm = drizzle(db)
  await orm.insert(courses).values({
    id,
    title: `Course ${id}`,
    language: 'en',
    translation: 'vi',
    license: 'test-only',
    testOnly: true,
    format: 1,
    importedAt: 1,
  })
  const rows = Array.from({ length: count }, (_, i) => ({
    courseId: id,
    id: `g${i}`,
    position: i,
    word: `word${i}`,
    meaning: `meaning ${i}`,
    example: `An example with word${i}.`,
    exampleWord: `word${i}`,
    hidden: hidden.includes(i),
    updatedAt: 1,
  }))
  // D1 limits bound parameters per statement.
  for (let i = 0; i < rows.length; i += 5) {
    await orm.insert(cards).values(rows.slice(i, i + 5))
  }
}

const user = { userId: 'u1', courseId: 'c', timeZone }

let reviewCount = 0
/** The student presses Again or Good. */
function answer(cardId: string, grade: 'again' | 'good', now = NOW) {
  reviewCount++
  return saveReview(db, {
    ...user,
    id: `r${reviewCount}`,
    cardId,
    grade,
    answer: null,
    quickCheck: false,
    durationMs: 3000,
    now,
  })
}

beforeEach(async () => {
  reviewCount = 0
  env = await createTestEnv()
  db = env.env.DB
  await drizzle(db)
    .insert(users)
    .values({ id: 'u1', name: 'Ada', email: 'ada@example.com' })
  await addCourse('c', 40, [2])
})
afterEach(async () => {
  await env.dispose()
})

describe('canStudy', () => {
  let classCount = 0
  async function classWith(courseId: string, members: string[]) {
    classCount++
    const id = `CLASS${classCount}X`
    await drizzle(db).insert(classes).values({
      id,
      name: 'A class',
      teacherId: 't1',
      courseId,
      joinCode: id,
      createdAt: 1,
    })
    for (const userId of members) {
      await drizzle(db)
        .insert(classMembers)
        .values({ classId: id, userId, joinedAt: 1 })
    }
    return id
  }

  beforeEach(async () => {
    await drizzle(db)
      .insert(users)
      .values([
        { id: 't1', name: 'Lan', email: 'lan@example.com', role: 'teacher' },
        {
          id: 's1',
          name: 'Minh',
          email: 'minh@students.invalid',
          role: 'student',
        },
      ])
    await addCourse('other', 1)
  })

  it('lets admins study any course', async () => {
    expect(await canStudy(db, { id: 'u1', role: 'admin' }, 'c')).toBe(true)
  })
  it('lets members of a class with the course study it', async () => {
    const student = { id: 's1', role: 'student' }
    expect(await canStudy(db, student, 'c')).toBe(false)
    await classWith('other', ['s1'])
    expect(await canStudy(db, student, 'c')).toBe(false)
    const classId = await classWith('c', ['s1'])
    expect(await canStudy(db, student, 'c')).toBe(true)
    await drizzle(db)
      .delete(classMembers)
      .where(eq(classMembers.classId, classId))
    expect(await canStudy(db, student, 'c')).toBe(false)
  })
  it('doesn’t let a teacher study by teaching', async () => {
    await classWith('c', [])
    expect(await canStudy(db, { id: 't1', role: 'teacher' }, 'c')).toBe(false)
  })
})

describe('new words a day', () => {
  const fresh = async (now = NOW) =>
    (await getToday(db, { ...user, now })).fresh

  it('is 20 until the student chooses', async () => {
    expect(await newPerDay(db, 'u1', 'c')).toBe(20)
  })
  it('keeps the student’s latest choice, for that course only', async () => {
    await addCourse('other', 1)
    await setNewPerDay(db, 'u1', 'c', 5)
    await setNewPerDay(db, 'u1', 'c', 30)
    expect(await newPerDay(db, 'u1', 'c')).toBe(30)
    expect(await newPerDay(db, 'u1', 'other')).toBe(20)
  })
  it('doesn’t change another student’s number', async () => {
    await drizzle(db)
      .insert(users)
      .values({ id: 'u2', name: 'Minh', email: 'minh@students.invalid' })
    await setNewPerDay(db, 'u1', 'c', 5)
    expect(await newPerDay(db, 'u2', 'c')).toBe(20)
  })
  it('applies today, less the words already started', async () => {
    for (const id of ['g0', 'g1', 'g3', 'g4', 'g5', 'g6']) {
      await answer(id, 'good')
    }
    expect(await fresh()).toBe(14)
    await setNewPerDay(db, 'u1', 'c', 30)
    expect(await fresh()).toBe(24)
    await setNewPerDay(db, 'u1', 'c', 5)
    expect(await fresh()).toBe(0)
    expect(await fresh(NOW + DAY)).toBe(5)
  })
  it('is part of today', async () => {
    await setNewPerDay(db, 'u1', 'c', 30)
    expect((await getToday(db, { ...user, now: NOW })).newPerDay).toBe(30)
  })
  it('sets how many new cards a session gets', async () => {
    await setNewPerDay(db, 'u1', 'c', 5)
    const cardsNow = await getSessionCards(db, { ...user, now: NOW })
    expect(cardsNow.fresh).toHaveLength(5)
  })
})

describe('getStudyCourse', () => {
  it('finds a course or returns null', async () => {
    expect(await getStudyCourse(db, 'c')).toEqual({
      id: 'c',
      title: 'Course c',
      language: 'en',
      translation: 'vi',
    })
    expect(await getStudyCourse(db, 'nope')).toBeNull()
  })
})

describe('a first day', () => {
  it('offers the day’s new cards and nothing due', async () => {
    expect(await getToday(db, { ...user, now: NOW })).toEqual({
      day: '2026-12-15',
      streak: 0,
      due: 0,
      fresh: 20,
      minutes: 10,
      newPerDay: 20,
      studiedDays: [],
      cardsToday: 0,
      started: 0,
      words: 39,
    })
  })
  it('gives new cards in deck order, skipping hidden ones', async () => {
    const { due, fresh } = await getSessionCards(db, { ...user, now: NOW })
    expect(due).toEqual([])
    expect(fresh).toHaveLength(20)
    expect(fresh.slice(0, 4).map((c) => c.id)).toEqual(['g0', 'g1', 'g3', 'g4'])
    expect(fresh[0]).toMatchObject({
      word: 'word0',
      meaning: 'meaning 0',
      example: 'An example with word0.',
      exampleWord: 'word0',
      meaningWord: null,
    })
  })
  it('offers no more new cards than are left', async () => {
    await addCourse('small', 3)
    const today = await getToday(db, { ...user, courseId: 'small', now: NOW })
    expect(today.fresh).toBe(3)
  })
})

describe('saveReview', () => {
  it('schedules and logs an answer', async () => {
    expect(await answer('g0', 'good')).toMatchObject({
      rating: 3,
      duplicate: false,
    })
    const orm = drizzle(db)
    const [state] = await orm.select().from(cardStates)
    expect(state).toMatchObject({
      cardId: 'g0',
      reps: 1,
      firstDay: '2026-12-15',
    })
    expect(state.due).toBeGreaterThanOrEqual(NOW + DAY)
    expect(await orm.select().from(reviews)).toEqual([
      {
        id: 'r1',
        userId: 'u1',
        courseId: 'c',
        cardId: 'g0',
        reviewedAt: NOW,
        day: '2026-12-15',
        rating: 3,
        answer: null,
        durationMs: 3000,
        quickCheck: false,
      },
    ])
  })
  it('keeps the student’s own grade, whatever they typed', async () => {
    const own = { ...user, durationMs: 1, now: NOW, quickCheck: false }
    const typo = { ...own, id: 'a', cardId: 'g0', answer: 'wrod0' }
    expect((await saveReview(db, { ...typo, grade: 'good' }))?.rating).toBe(3)
    const right = { ...own, id: 'b', cardId: 'g1', answer: 'word1' }
    expect((await saveReview(db, { ...right, grade: 'again' }))?.rating).toBe(1)
  })
  it('marks a quick check and keeps what was typed', async () => {
    const saved = await saveReview(db, {
      ...user,
      id: 'a',
      cardId: 'g0',
      grade: 'good',
      answer: 'wrod0',
      quickCheck: true,
      durationMs: 1,
      now: NOW,
    })
    expect(saved?.rating).toBe(3)
    const [row] = await drizzle(db).select().from(reviews)
    expect(row).toMatchObject({ answer: 'wrod0', quickCheck: true })
  })
  it('ignores a retried save', async () => {
    const save = {
      ...user,
      id: 'same',
      cardId: 'g0',
      grade: 'good' as const,
      answer: 'word0',
      quickCheck: false,
      durationMs: 1000,
      now: NOW,
    }
    await saveReview(db, save)
    expect(await saveReview(db, save)).toEqual({
      rating: 3,
      duplicate: true,
    })
    const orm = drizzle(db)
    expect(await orm.select().from(reviews)).toHaveLength(1)
    const [state] = await orm.select().from(cardStates)
    expect(state.reps).toBe(1)
  })
  it('keeps the first day when a card is answered again', async () => {
    await answer('g0', 'again')
    await answer('g0', 'good', NOW + 2 * DAY)
    const [state] = await drizzle(db).select().from(cardStates)
    expect(state).toMatchObject({ reps: 2, firstDay: '2026-12-15' })
  })
  it('refuses hidden and unknown cards', async () => {
    expect(await answer('g2', 'good')).toBeNull()
    expect(await answer('zzz', 'good')).toBeNull()
    expect(await drizzle(db).select().from(reviews)).toEqual([])
  })
  it('caps the time taken at 5 minutes', async () => {
    await saveReview(db, {
      ...user,
      id: 'slow',
      cardId: 'g0',
      grade: 'good' as const,
      answer: 'word0',
      quickCheck: false,
      durationMs: 3_600_000,
      now: NOW,
    })
    const [row] = await drizzle(db).select().from(reviews)
    expect(row.durationMs).toBe(300_000)
  })
})

describe('later days', () => {
  it('counts new cards against the day they were started', async () => {
    for (const id of ['g0', 'g1', 'g3']) await answer(id, 'again')
    expect((await getToday(db, { ...user, now: NOW })).fresh).toBe(17)
    const tomorrow = await getToday(db, { ...user, now: NOW + DAY })
    expect(tomorrow.fresh).toBe(20)
  })
  it('makes answered cards due again and counts the streak', async () => {
    await answer('g0', 'good')
    await answer('g1', 'again')
    const later = NOW + 30 * DAY
    const today = await getToday(db, { ...user, now: later })
    expect(today.due).toBe(2)
    expect(today.streak).toBe(0)
    const { due, fresh } = await getSessionCards(db, { ...user, now: later })
    // The missed card is the most overdue.
    expect(due.map((c) => c.id)).toEqual(['g1', 'g0'])
    expect(fresh.map((c) => c.id)).not.toContain('g0')

    await answer('g0', 'good', NOW + DAY)
    expect((await getToday(db, { ...user, now: NOW + DAY })).streak).toBe(2)
  })
  it('leaves hidden cards out of reviews', async () => {
    await answer('g0', 'good')
    await drizzle(db)
      .update(cards)
      .set({ hidden: true })
      .where(and(eq(cards.courseId, 'c'), eq(cards.id, 'g0')))
    const today = await getToday(db, { ...user, now: NOW + 30 * DAY })
    expect(today.due).toBe(0)
  })
  it('gives at most 100 reviews a session', async () => {
    await addCourse('big', 120)
    const orm = drizzle(db)
    const states = Array.from({ length: 120 }, (_, i) => ({
      userId: 'u1',
      courseId: 'big',
      cardId: `g${i}`,
      due: NOW - (i + 1) * 1000,
      stability: 1,
      difficulty: 5,
      state: 2,
      status: 'review',
      scheduledDays: 1,
      learningStep: 0,
      reps: 1,
      lapses: 0,
      lastReview: NOW - DAY,
      firstDay: '2026-12-14',
    }))
    for (let i = 0; i < states.length; i += 5) {
      await orm.insert(cardStates).values(states.slice(i, i + 5))
    }
    const big = { ...user, courseId: 'big', now: NOW }
    expect((await getToday(db, big)).due).toBe(120)
    const { due } = await getSessionCards(db, big)
    expect(due).toHaveLength(100)
    expect(due[0].id).toBe('g119')
  })
})

describe('progress', () => {
  const progress = async (now = NOW) => {
    const today = await getToday(db, { ...user, now })
    const { studiedDays, cardsToday, started, words } = today
    return { studiedDays, cardsToday, started, words }
  }

  it('lists the days studied, oldest first, with their gaps', async () => {
    await answer('g0', 'good', NOW + 3 * DAY)
    await answer('g1', 'good')
    await answer('g3', 'good')
    expect((await progress(NOW + 4 * DAY)).studiedDays).toEqual([
      '2026-12-15',
      '2026-12-18',
    ])
  })
  it('counts each card answered today once', async () => {
    await answer('g0', 'again')
    await answer('g0', 'good')
    await answer('g1', 'good')
    expect((await progress()).cardsToday).toBe(2)
    expect((await progress(NOW + DAY)).cardsToday).toBe(0)
  })
  it('counts study before 4 a.m. for the day before', async () => {
    const night = Date.parse('2026-12-16T03:00:00Z')
    await answer('g0', 'good', night)
    expect(await progress(night)).toMatchObject({
      studiedDays: ['2026-12-15'],
      cardsToday: 1,
    })
    expect((await progress(night + 2 * 60 * 60 * 1000)).cardsToday).toBe(0)
  })
  it('leaves hidden cards out of the words', async () => {
    await answer('g0', 'good')
    await answer('g1', 'good')
    expect(await progress()).toMatchObject({ started: 2, words: 39 })
    await drizzle(db)
      .update(cards)
      .set({ hidden: true })
      .where(and(eq(cards.courseId, 'c'), eq(cards.id, 'g0')))
    expect(await progress()).toMatchObject({ started: 1, words: 38 })
  })
  it('leaves out other students and other courses', async () => {
    await drizzle(db)
      .insert(users)
      .values({ id: 'u2', name: 'Minh', email: 'minh@students.invalid' })
    await addCourse('other', 3)
    await answer('g0', 'good')
    const nothing = { studiedDays: [], cardsToday: 0, started: 0 }
    expect(
      await getToday(db, { ...user, userId: 'u2', now: NOW }),
    ).toMatchObject({ ...nothing, words: 39 })
    expect(
      await getToday(db, { ...user, courseId: 'other', now: NOW }),
    ).toMatchObject({ ...nothing, words: 3 })
  })
})
