// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { drizzle } from 'drizzle-orm/d1'
import { createTestEnv } from '#/lib/testing/cf-env'
import { cards, courses } from '#/lib/db/schema'
import {
  CARDS_PER_PAGE,
  getCard,
  getCourse,
  listCards,
  listCourses,
} from './browse'

const course = (id: string, importedAt: number) => ({
  id,
  title: `Course ${id}`,
  language: 'en',
  translation: 'vi',
  license: 'test-only',
  testOnly: true,
  format: 1,
  importedAt,
})

const card = (courseId: string, position: number, extra = {}) => ({
  courseId,
  id: `g${position}`,
  position,
  word: `word${position}`,
  meaning: `meaning ${position}`,
  example: `Example with word${position}.`,
  exampleWord: `word${position}`,
  updatedAt: 1,
  ...extra,
})

let env: Awaited<ReturnType<typeof createTestEnv>>
let db: D1Database

beforeAll(async () => {
  env = await createTestEnv()
  db = env.env.DB
  const orm = drizzle(db)
  await orm.insert(courses).values([course('old', 1), course('new', 2)])
  // "new": 250 cards; 1 and 3 hidden; 5 has audio and an image.
  const rows = Array.from({ length: 250 }, (_, i) =>
    card('new', i, {
      hidden: i === 1 || i === 3,
      ...(i === 5 && { exampleAudio: `${'a'.repeat(64)}.mp3` }),
      ...(i === 5 && { image: `${'b'.repeat(64)}.png` }),
    }),
  )
  rows[7] = { ...rows[7], word: 'Afraid' }
  // D1 limits bound parameters per query, so insert in chunks.
  for (let i = 0; i < rows.length; i += 5) {
    await orm.insert(cards).values(rows.slice(i, i + 5))
  }
  await orm.insert(cards).values(card('old', 0))
})
afterAll(async () => {
  await env.dispose()
})

describe('listCourses', () => {
  it('lists courses newest import first with card counts', async () => {
    const list = await listCourses(db)
    expect(list.map((c) => c.id)).toEqual(['new', 'old'])
    expect(list[0]).toMatchObject({
      title: 'Course new',
      testOnly: true,
      license: 'test-only',
      cardCount: 248,
      hiddenCount: 2,
    })
    expect(list[1]).toMatchObject({ cardCount: 1, hiddenCount: 0 })
  })
})

describe('getCourse', () => {
  it('finds a course with its counts', async () => {
    expect(await getCourse(db, 'new')).toMatchObject({
      id: 'new',
      cardCount: 248,
      hiddenCount: 2,
    })
  })

  it('returns null for an unknown course', async () => {
    expect(await getCourse(db, 'nope')).toBeNull()
  })
})

describe('listCards', () => {
  it('pages visible cards in deck order', async () => {
    const page1 = await listCards(db, { courseId: 'new' })
    expect(page1.total).toBe(248)
    expect(page1.pageCount).toBe(3)
    expect(page1.cards).toHaveLength(CARDS_PER_PAGE)
    expect(page1.cards.slice(0, 3).map((c) => c.position)).toEqual([0, 2, 4])

    const page3 = await listCards(db, { courseId: 'new', page: 3 })
    expect(page3.cards).toHaveLength(48)
    expect(page3.cards.at(-1)?.position).toBe(249)
  })

  it('includes hidden cards when asked', async () => {
    const list = await listCards(db, { courseId: 'new', showHidden: true })
    expect(list.total).toBe(250)
    expect(list.cards.slice(0, 2)).toMatchObject([
      { position: 0, hidden: false },
      { position: 1, hidden: true },
    ])
  })

  it('says which cards have audio and an image', async () => {
    const { cards: list } = await listCards(db, { courseId: 'new' })
    expect(list.find((c) => c.position === 5)).toMatchObject({
      hasAudio: true,
      hasImage: true,
    })
    expect(list.find((c) => c.position === 4)).toMatchObject({
      hasAudio: false,
      hasImage: false,
    })
  })

  it('searches words ignoring case', async () => {
    const found = await listCards(db, { courseId: 'new', q: 'afr' })
    expect(found.cards.map((c) => c.word)).toEqual(['Afraid'])
    expect(found.total).toBe(1)
  })

  it('treats % and _ in a search as plain text', async () => {
    expect((await listCards(db, { courseId: 'new', q: '%' })).total).toBe(0)
    expect((await listCards(db, { courseId: 'new', q: 'word_' })).total).toBe(0)
  })

  it('gives an empty page past the end', async () => {
    const list = await listCards(db, { courseId: 'new', page: 9 })
    expect(list.cards).toEqual([])
    expect(list.total).toBe(248)
  })
})

describe('getCard', () => {
  it('gives the card with its visible neighbours', async () => {
    const found = await getCard(db, { courseId: 'new', cardId: 'g2' })
    expect(found?.card).toMatchObject({ id: 'g2', word: 'word2' })
    expect(found?.prevId).toBe('g0')
    expect(found?.nextId).toBe('g4')
  })

  it('steps through hidden cards when asked', async () => {
    const found = await getCard(db, {
      courseId: 'new',
      cardId: 'g2',
      showHidden: true,
    })
    expect(found?.prevId).toBe('g1')
    expect(found?.nextId).toBe('g3')
  })

  it('has no neighbour before the first or after the last card', async () => {
    expect(
      (await getCard(db, { courseId: 'new', cardId: 'g0' }))?.prevId,
    ).toBeNull()
    expect(
      (await getCard(db, { courseId: 'new', cardId: 'g249' }))?.nextId,
    ).toBeNull()
  })

  it('still shows a hidden card opened directly', async () => {
    const found = await getCard(db, { courseId: 'new', cardId: 'g1' })
    expect(found?.card.hidden).toBe(true)
    expect(found?.prevId).toBe('g0')
    expect(found?.nextId).toBe('g2')
  })

  it('returns null for an unknown card or course', async () => {
    expect(await getCard(db, { courseId: 'new', cardId: 'zz' })).toBeNull()
    expect(await getCard(db, { courseId: 'old', cardId: 'g2' })).toBeNull()
  })
})
