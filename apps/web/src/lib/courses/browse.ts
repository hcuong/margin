// Read-only queries for the admin course browser.
import { and, asc, count, desc, eq, gt, lt, sql } from 'drizzle-orm'
import type { SQL } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import { cards, courses } from '#/lib/db/schema'

export const CARDS_PER_PAGE = 100

export type CourseSummary = typeof courses.$inferSelect & {
  /** Cards students can see. */
  cardCount: number
  hiddenCount: number
}

export type CardSummary = {
  id: string
  position: number
  word: string
  meaning: string
  hidden: boolean
  hasAudio: boolean
  hasImage: boolean
}

export type Card = typeof cards.$inferSelect

const courseColumns = {
  id: courses.id,
  title: courses.title,
  language: courses.language,
  translation: courses.translation,
  license: courses.license,
  testOnly: courses.testOnly,
  format: courses.format,
  importedAt: courses.importedAt,
  cardCount: sql<number>`count(${cards.id}) filter (where ${cards.hidden} = 0)`,
  hiddenCount: sql<number>`count(${cards.id}) filter (where ${cards.hidden} = 1)`,
}

function coursesWithCounts(db: D1Database) {
  return drizzle(db)
    .select(courseColumns)
    .from(courses)
    .leftJoin(cards, eq(cards.courseId, courses.id))
    .groupBy(courses.id)
}

/** Every course, newest import first, with card counts. */
export async function listCourses(db: D1Database): Promise<CourseSummary[]> {
  return coursesWithCounts(db).orderBy(desc(courses.importedAt), courses.id)
}

export async function getCourse(
  db: D1Database,
  id: string,
): Promise<CourseSummary | null> {
  const course = await coursesWithCounts(db).where(eq(courses.id, id)).get()
  return course ?? null
}

/** Cards of a course in deck order, a page at a time (pages count from 1). */
export async function listCards(
  db: D1Database,
  {
    courseId,
    q = '',
    page = 1,
    showHidden = false,
  }: { courseId: string; q?: string; page?: number; showHidden?: boolean },
): Promise<{ cards: CardSummary[]; total: number; pageCount: number }> {
  const filters: SQL[] = [eq(cards.courseId, courseId)]
  if (!showHidden) filters.push(eq(cards.hidden, false))
  const search = q.trim().toLowerCase()
  // instr, not LIKE, so % and _ in a search are plain text.
  if (search) filters.push(sql`instr(lower(${cards.word}), ${search}) > 0`)
  const where = and(...filters)

  const orm = drizzle(db)
  const [{ total }] = await orm
    .select({ total: count() })
    .from(cards)
    .where(where)
  const rows = await orm
    .select({
      id: cards.id,
      position: cards.position,
      word: cards.word,
      meaning: cards.meaning,
      hidden: cards.hidden,
      hasAudio: sql<number>`coalesce(${cards.wordAudio}, ${cards.meaningAudio}, ${cards.exampleAudio}) is not null`,
      hasImage: sql<number>`${cards.image} is not null`,
    })
    .from(cards)
    .where(where)
    .orderBy(asc(cards.position))
    .limit(CARDS_PER_PAGE)
    .offset((Math.max(1, Math.floor(page)) - 1) * CARDS_PER_PAGE)

  return {
    cards: rows.map((row) => ({
      ...row,
      hasAudio: Boolean(row.hasAudio),
      hasImage: Boolean(row.hasImage),
    })),
    total,
    pageCount: Math.ceil(total / CARDS_PER_PAGE),
  }
}

/**
 * One card (hidden or not) and the ids of the cards before and after it in
 * deck order. Hidden cards are skipped as neighbours unless `showHidden`.
 */
export async function getCard(
  db: D1Database,
  {
    courseId,
    cardId,
    showHidden = false,
  }: { courseId: string; cardId: string; showHidden?: boolean },
): Promise<{
  card: Card
  prevId: string | null
  nextId: string | null
} | null> {
  const orm = drizzle(db)
  const card = await orm
    .select()
    .from(cards)
    .where(and(eq(cards.courseId, courseId), eq(cards.id, cardId)))
    .get()
  if (!card) return null

  const neighbour = async (before: boolean) => {
    const row = await orm
      .select({ id: cards.id })
      .from(cards)
      .where(
        and(
          eq(cards.courseId, courseId),
          before
            ? lt(cards.position, card.position)
            : gt(cards.position, card.position),
          showHidden ? undefined : eq(cards.hidden, false),
        ),
      )
      .orderBy(before ? desc(cards.position) : asc(cards.position))
      .get()
    return row?.id ?? null
  }

  const [prevId, nextId] = await Promise.all([
    neighbour(true),
    neighbour(false),
  ])
  return { card, prevId, nextId }
}
