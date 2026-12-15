import { and, eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import type { BatchItem } from 'drizzle-orm/batch'
import { cards, courses } from '#/lib/db/schema'
import { contentTypeFor } from '#/lib/media/content-type'
import type { MarginEnv } from '#/lib/testing/cf-env'
import type { Course, CourseCard } from './format'

export type ImportSummary = {
  cardsAdded: number
  cardsUpdated: number
  cardsUnchanged: number
  cardsHidden: number
  mediaUploaded: number
  mediaExisting: number
}

export type ImportOptions = {
  /** Called after each media file is uploaded. The library never prints. */
  onProgress?: (event: { uploaded: number; total: number }) => void
}

const BATCH_SIZE = 50
const MEDIA_CONCURRENCY = 8
const CACHE_CONTROL = 'public, max-age=31536000, immutable'

const MEDIA_FIELDS = [
  'wordAudio',
  'meaningAudio',
  'exampleAudio',
  'image',
] as const

/** Distinct media file names the course's cards refer to. */
export function courseMedia(course: Course): string[] {
  const names = new Set<string>()
  for (const card of course.cards) {
    for (const field of MEDIA_FIELDS) {
      const name = card[field]
      if (name !== null) names.add(name)
    }
  }
  return [...names]
}

/** Keys of every object under `media/`, read a page at a time. */
async function listMedia(bucket: R2Bucket): Promise<Set<string>> {
  const keys = new Set<string>()
  let cursor: string | undefined
  do {
    const page = await bucket.list({ prefix: 'media/', cursor })
    for (const object of page.objects) keys.add(object.key)
    cursor = page.truncated ? page.cursor : undefined
  } while (cursor)
  return keys
}

/** Runs `task` on every item, at most `limit` at a time; stops at the first error. */
async function runPool<T>(
  items: T[],
  limit: number,
  task: (item: T) => Promise<void>,
): Promise<void> {
  let next = 0
  let failed = false
  const worker = async () => {
    while (!failed && next < items.length) {
      const item = items[next++]
      try {
        await task(item)
      } catch (error) {
        failed = true
        throw error
      }
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, worker),
  )
}

const CARD_FIELDS = [
  'word',
  'meaning',
  'example',
  'exampleWord',
  'meaningWord',
  'translation',
  'ipa',
  ...MEDIA_FIELDS,
] as const satisfies readonly (keyof CourseCard)[]

type StoredCard = typeof cards.$inferSelect

function isUnchanged(
  stored: StoredCard,
  card: CourseCard,
  position: number,
): boolean {
  return (
    !stored.hidden &&
    stored.position === position &&
    CARD_FIELDS.every((field) => stored[field] === card[field])
  )
}

/**
 * Loads a course into D1/R2. Media first, so a card never points at a file
 * that is not in R2; then the course row; then cards. Every step is
 * idempotent, so an interrupted import is finished by running it again.
 */
export async function importCourse(
  env: MarginEnv,
  course: Course,
  readMedia: (name: string) => Promise<Uint8Array>,
  now: number = Date.now(),
  options: ImportOptions = {},
): Promise<ImportSummary> {
  const summary: ImportSummary = {
    cardsAdded: 0,
    cardsUpdated: 0,
    cardsUnchanged: 0,
    cardsHidden: 0,
    mediaUploaded: 0,
    mediaExisting: 0,
  }

  const wanted = courseMedia(course)
  const inBucket = await listMedia(env.MEDIA)
  const missing = wanted.filter((name) => !inBucket.has(`media/${name}`))
  summary.mediaExisting = wanted.length - missing.length
  await runPool(missing, MEDIA_CONCURRENCY, async (name) => {
    await env.MEDIA.put(`media/${name}`, await readMedia(name), {
      httpMetadata: {
        contentType: contentTypeFor(name),
        cacheControl: CACHE_CONTROL,
      },
    })
    summary.mediaUploaded++
    options.onProgress?.({
      uploaded: summary.mediaUploaded,
      total: missing.length,
    })
  })

  const db = drizzle(env.DB)
  const courseRow = {
    title: course.title,
    language: course.language,
    translation: course.translation,
    license: course.license,
    testOnly: course.testOnly,
    format: course.format,
    importedAt: now,
  }
  await db
    .insert(courses)
    .values({ id: course.id, ...courseRow })
    .onConflictDoUpdate({ target: courses.id, set: courseRow })

  const stored = new Map(
    (await db.select().from(cards).where(eq(cards.courseId, course.id))).map(
      (row) => [row.id, row],
    ),
  )

  const statements: BatchItem<'sqlite'>[] = []
  const inFile = new Set<string>()
  course.cards.forEach((card, position) => {
    inFile.add(card.id)
    const existing = stored.get(card.id)
    if (existing && isUnchanged(existing, card, position)) {
      summary.cardsUnchanged++
      return
    }
    if (existing) summary.cardsUpdated++
    else summary.cardsAdded++

    const values = {
      position,
      ...Object.fromEntries(CARD_FIELDS.map((f) => [f, card[f]])),
      hidden: false,
      updatedAt: now,
    } as Omit<typeof cards.$inferInsert, 'courseId' | 'id'>
    statements.push(
      db
        .insert(cards)
        .values({ courseId: course.id, id: card.id, ...values })
        .onConflictDoUpdate({
          target: [cards.courseId, cards.id],
          set: values,
        }),
    )
  })

  for (const row of stored.values()) {
    if (inFile.has(row.id) || row.hidden) continue
    summary.cardsHidden++
    statements.push(
      db
        .update(cards)
        .set({ hidden: true, updatedAt: now })
        .where(and(eq(cards.courseId, course.id), eq(cards.id, row.id))),
    )
  }

  for (let i = 0; i < statements.length; i += BATCH_SIZE) {
    const chunk = statements.slice(i, i + BATCH_SIZE)
    await db.batch(chunk as [BatchItem<'sqlite'>, ...BatchItem<'sqlite'>[]])
  }

  return summary
}
