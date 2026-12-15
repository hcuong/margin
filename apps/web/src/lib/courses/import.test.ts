// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { and, eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import { createTestEnv } from '#/lib/testing/cf-env'
import type { MarginEnv } from '#/lib/testing/cf-env'
import { cards } from '#/lib/db/schema'
import type { Course } from './format'
import { courseMedia, importCourse } from './import'

const hex = (c: string) => c.repeat(64)
const mp3 = (c: string) => `${hex(c)}.mp3`
const png = (c: string) => `${hex(c)}.png`

function makeCourse(id = 'demo'): Course {
  const card = (n: number, extra: Partial<Course['cards'][number]> = {}) => ({
    id: `g${n}`,
    word: `word${n}`,
    meaning: `meaning ${n}`,
    example: `Example with word${n}.`,
    exampleWord: `word${n}`,
    meaningWord: null,
    translation: null,
    ipa: null,
    wordAudio: null,
    meaningAudio: null,
    exampleAudio: null,
    image: null,
    ...extra,
  })
  return {
    format: 1,
    id,
    title: 'Demo',
    language: 'en',
    translation: null,
    license: 'test-only',
    testOnly: true,
    cards: [
      card(1, { wordAudio: mp3('a'), image: png('b') }),
      card(2, { wordAudio: mp3('a'), exampleAudio: mp3('c') }),
      card(3),
    ],
  }
}

const readMedia = async (name: string) => new TextEncoder().encode(name)

describe('courseMedia', () => {
  it('lists distinct media names', () => {
    expect(courseMedia(makeCourse()).sort()).toEqual(
      [mp3('a'), png('b'), mp3('c')].sort(),
    )
  })
})

describe('importCourse', () => {
  let ctx: Awaited<ReturnType<typeof createTestEnv>>
  let env: MarginEnv

  beforeEach(async () => {
    ctx = await createTestEnv()
    env = ctx.env
  })
  afterEach(async () => {
    await ctx.dispose()
  })

  const rows = (courseId = 'demo') =>
    drizzle(env.DB).select().from(cards).where(eq(cards.courseId, courseId))

  it('imports cards and media the first time', async () => {
    const summary = await importCourse(env, makeCourse(), readMedia, 1000)
    expect(summary).toEqual({
      cardsAdded: 3,
      cardsUpdated: 0,
      cardsUnchanged: 0,
      cardsHidden: 0,
      mediaUploaded: 3,
      mediaExisting: 0,
    })

    const object = await env.MEDIA.get(`media/${mp3('a')}`)
    expect(object?.httpMetadata?.contentType).toBe('audio/mpeg')
    expect(object?.httpMetadata?.cacheControl).toBe(
      'public, max-age=31536000, immutable',
    )
    expect(await object?.text()).toBe(mp3('a'))
    expect((await rows()).map((r) => r.position).sort()).toEqual([0, 1, 2])
  })

  it('does nothing the second time', async () => {
    await importCourse(env, makeCourse(), readMedia, 1000)
    const summary = await importCourse(env, makeCourse(), readMedia, 2000)
    expect(summary).toEqual({
      cardsAdded: 0,
      cardsUpdated: 0,
      cardsUnchanged: 3,
      cardsHidden: 0,
      mediaUploaded: 0,
      mediaExisting: 3,
    })
    expect((await rows()).every((r) => r.updatedAt === 1000)).toBe(true)
  })

  it('updates changed cards and hides dropped ones, then un-hides them', async () => {
    const original = makeCourse()
    await importCourse(env, original, readMedia, 1000)

    const changed: Course = {
      ...original,
      cards: [
        original.cards[0],
        { ...original.cards[1], meaning: 'new meaning' },
      ],
    }
    const summary = await importCourse(env, changed, readMedia, 2000)
    expect(summary).toMatchObject({
      cardsAdded: 0,
      cardsUpdated: 1,
      cardsHidden: 1,
      cardsUnchanged: 1,
    })

    const dropped = await drizzle(env.DB)
      .select()
      .from(cards)
      .where(and(eq(cards.courseId, 'demo'), eq(cards.id, 'g3')))
    expect(dropped).toHaveLength(1)
    expect(dropped[0].hidden).toBe(true)

    const back = await importCourse(env, original, readMedia, 3000)
    expect(back).toMatchObject({
      cardsAdded: 0,
      cardsUpdated: 2,
      cardsHidden: 0,
      cardsUnchanged: 1,
    })
    const all = await rows()
    expect(all.every((r) => !r.hidden)).toBe(true)
    expect(all.find((r) => r.id === 'g2')?.meaning).toBe('meaning 2')
  })

  it('finishes an interrupted import (media already in R2, no cards)', async () => {
    const course = makeCourse()
    for (const name of courseMedia(course)) {
      await env.MEDIA.put(`media/${name}`, await readMedia(name))
    }
    const summary = await importCourse(env, course, readMedia, 1000)
    expect(summary).toMatchObject({
      cardsAdded: 3,
      mediaUploaded: 0,
      mediaExisting: 3,
    })
  })

  it('does not re-upload media shared with another course', async () => {
    await importCourse(env, makeCourse('one'), readMedia, 1000)
    const summary = await importCourse(env, makeCourse('two'), readMedia, 1000)
    expect(summary.mediaUploaded).toBe(0)
    expect(summary.mediaExisting).toBe(3)
    expect(summary.cardsAdded).toBe(3)
  })

  it('imports more cards than fit in one batch', async () => {
    const base = makeCourse()
    const many: Course = {
      ...base,
      cards: Array.from({ length: 120 }, (_, i) => ({
        ...base.cards[2],
        id: `m${i}`,
        word: `w${i}`,
        example: `w${i}`,
        exampleWord: `w${i}`,
      })),
    }
    const summary = await importCourse(env, many, readMedia, 1000)
    expect(summary.cardsAdded).toBe(120)
    expect(await rows()).toHaveLength(120)
  })

  describe('media upload', () => {
    const bigCourse = (count: number): Course => {
      const base = makeCourse()
      return {
        ...base,
        cards: Array.from({ length: count }, (_, i) => ({
          ...base.cards[2],
          id: `n${i}`,
          word: `w${i}`,
          example: `w${i}`,
          exampleWord: `w${i}`,
          wordAudio: `${i.toString(16).padStart(64, '0')}.mp3`,
        })),
      }
    }

    it('uploads every file once, with bounded concurrency', async () => {
      const course = bigCourse(20)
      let active = 0
      let peak = 0
      const slowRead = async (name: string) => {
        active++
        peak = Math.max(peak, active)
        await new Promise((resolve) => setTimeout(resolve, 5))
        active--
        return readMedia(name)
      }
      const first = await importCourse(env, course, slowRead, 1000)
      expect(first).toMatchObject({ mediaUploaded: 20, mediaExisting: 0 })
      expect(peak).toBeGreaterThan(1)
      expect(peak).toBeLessThanOrEqual(8)
      const listed = await env.MEDIA.list({ prefix: 'media/' })
      expect(listed.objects).toHaveLength(20)

      const again = await importCourse(env, course, readMedia, 2000)
      expect(again).toMatchObject({ mediaUploaded: 0, mediaExisting: 20 })
    })

    it('stores the content type and cache control', async () => {
      await importCourse(env, makeCourse(), readMedia, 1000)
      const object = await env.MEDIA.head(`media/${mp3('a')}`)
      expect(object?.httpMetadata).toMatchObject({
        contentType: 'audio/mpeg',
        cacheControl: 'public, max-age=31536000, immutable',
      })
    })

    it('reports progress up to the number of missing files', async () => {
      const course = bigCourse(20)
      await env.MEDIA.put(`media/${course.cards[0].wordAudio}`, 'x')
      const events: { uploaded: number; total: number }[] = []
      const summary = await importCourse(env, course, readMedia, 1000, {
        onProgress: (event) => events.push(event),
      })
      expect(summary).toMatchObject({ mediaUploaded: 19, mediaExisting: 1 })
      expect(events.length).toBeGreaterThan(0)
      expect(events.every((e) => e.total === 19)).toBe(true)
      expect(events.map((e) => e.uploaded)).toEqual(
        [...events.map((e) => e.uploaded)].sort((a, b) => a - b),
      )
      expect(events.at(-1)).toEqual({ uploaded: 19, total: 19 })
    })

    it('does not report progress when nothing is missing', async () => {
      await importCourse(env, makeCourse(), readMedia, 1000)
      const events: unknown[] = []
      await importCourse(env, makeCourse(), readMedia, 2000, {
        onProgress: (event) => events.push(event),
      })
      expect(events).toEqual([])
    })

    it('finds existing files by listing, not one head per file', async () => {
      const heads: string[] = []
      const media = env.MEDIA
      const spy = new Proxy(media, {
        get(target, prop) {
          if (prop === 'head') {
            return (key: string) => {
              heads.push(key)
              return target.head(key)
            }
          }
          const value = Reflect.get(target, prop, target)
          return typeof value === 'function' ? value.bind(target) : value
        },
      })
      await importCourse({ ...env, MEDIA: spy }, makeCourse(), readMedia, 1000)
      expect(heads).toEqual([])
    })

    it('pages through the listing when the bucket holds many objects', async () => {
      // Fillers sort before the course's files, so they fill the first page.
      for (let i = 0; i < 1001; i++) {
        await env.MEDIA.put(`media/0-${String(i).padStart(5, '0')}`, 'x')
      }
      const course = makeCourse()
      for (const name of courseMedia(course)) {
        await env.MEDIA.put(`media/${name}`, 'x')
      }
      const summary = await importCourse(env, course, readMedia, 1000)
      expect(summary).toMatchObject({ mediaUploaded: 0, mediaExisting: 3 })
    })
  })
})
