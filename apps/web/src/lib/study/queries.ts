// Reads and writes behind the study screen. Plain functions on a D1 binding,
// so tests run them against a throwaway database.
import { and, asc, count, countDistinct, eq, isNull, lt } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import { cardStates, cards, courses, reviews } from '#/lib/db/schema'
import { localDay, startOfNextDay, streak } from '#/lib/learning/days'
import { estimateMinutes } from '#/lib/learning/estimate'
import type { Grade } from '#/lib/learning/grade'
import { AGAIN, GOOD, review } from '#/lib/learning/scheduler'
import type { Rating } from '#/lib/learning/scheduler'
import { MAX_REVIEWS } from '#/lib/learning/session'
import { newPerDay } from './settings'

/** Longest time counted for one answer. */
const MAX_DURATION_MS = 5 * 60 * 1000

export type StudyCourse = {
  id: string
  title: string
  language: string
  translation: string | null
}

/** What the card views need, plus the id. */
export type StudyCard = {
  id: string
  word: string
  meaning: string
  example: string
  exampleWord: string
  meaningWord: string | null
  translation: string | null
  ipa: string | null
  wordAudio: string | null
  meaningAudio: string | null
  exampleAudio: string | null
  image: string | null
}

export type Today = {
  day: string
  streak: number
  /** Every card due today, even past the session's 100. */
  due: number
  fresh: number
  minutes: number
  /** The student's setting; `fresh` is what is left of it. */
  newPerDay: number
  /** Every day with a saved answer, oldest first. */
  studiedDays: string[]
  /** Different cards answered today. */
  cardsToday: number
  /** Words answered at least once, out of the course's `words`. */
  started: number
  words: number
}

type Who = { userId: string; courseId: string; now: number; timeZone: string }

const cardColumns = {
  id: cards.id,
  word: cards.word,
  meaning: cards.meaning,
  example: cards.example,
  exampleWord: cards.exampleWord,
  meaningWord: cards.meaningWord,
  translation: cards.translation,
  ipa: cards.ipa,
  wordAudio: cards.wordAudio,
  meaningAudio: cards.meaningAudio,
  exampleAudio: cards.exampleAudio,
  image: cards.image,
}

const stateOfCard = (userId: string) =>
  and(
    eq(cardStates.userId, userId),
    eq(cardStates.courseId, cards.courseId),
    eq(cardStates.cardId, cards.id),
  )

export async function getStudyCourse(
  db: D1Database,
  courseId: string,
): Promise<StudyCourse | null> {
  const course = await drizzle(db)
    .select({
      id: courses.id,
      title: courses.title,
      language: courses.language,
      translation: courses.translation,
    })
    .from(courses)
    .where(eq(courses.id, courseId))
    .get()
  return course ?? null
}

/** Visible cards due before the student's next day starts. */
function dueFilter({ userId, courseId, now, timeZone }: Who) {
  return and(
    eq(cardStates.userId, userId),
    eq(cardStates.courseId, courseId),
    lt(cardStates.due, startOfNextDay(now, timeZone)),
    eq(cards.hidden, false),
  )
}

/** Visible cards the student has never answered. */
function unseenFilter({ courseId }: Who) {
  return and(
    eq(cards.courseId, courseId),
    eq(cards.hidden, false),
    isNull(cardStates.cardId),
  )
}

/** The student's new words a day, and how many are left for today. */
async function freshAllowance(
  db: D1Database,
  who: Who,
): Promise<{ perDay: number; fresh: number }> {
  const orm = drizzle(db)
  const [perDay, [{ started }], [{ unseen }]] = await Promise.all([
    newPerDay(db, who.userId, who.courseId),
    orm
      .select({ started: count() })
      .from(cardStates)
      .where(
        and(
          eq(cardStates.userId, who.userId),
          eq(cardStates.courseId, who.courseId),
          eq(cardStates.firstDay, localDay(who.now, who.timeZone)),
        ),
      ),
    orm
      .select({ unseen: count() })
      .from(cards)
      .leftJoin(cardStates, stateOfCard(who.userId))
      .where(unseenFilter(who)),
  ])
  return { perDay, fresh: Math.min(Math.max(0, perDay - started), unseen) }
}

export async function getToday(db: D1Database, who: Who): Promise<Today> {
  const orm = drizzle(db)
  const day = localDay(who.now, who.timeZone)
  const [[{ due }], { perDay, fresh }, days, [{ started, words }]] =
    await Promise.all([
      orm
        .select({ due: count() })
        .from(cardStates)
        .innerJoin(
          cards,
          and(
            eq(cards.courseId, cardStates.courseId),
            eq(cards.id, cardStates.cardId),
          ),
        )
        .where(dueFilter(who)),
      freshAllowance(db, who),
      orm
        .select({ day: reviews.day, cards: countDistinct(reviews.cardId) })
        .from(reviews)
        .where(
          and(
            eq(reviews.userId, who.userId),
            eq(reviews.courseId, who.courseId),
          ),
        )
        .groupBy(reviews.day)
        .orderBy(asc(reviews.day)),
      // Hidden cards count in neither number.
      orm
        .select({ started: count(cardStates.cardId), words: count() })
        .from(cards)
        .leftJoin(cardStates, stateOfCard(who.userId))
        .where(and(eq(cards.courseId, who.courseId), eq(cards.hidden, false))),
    ])
  const studiedDays = days.map((row) => row.day)
  return {
    day,
    streak: streak(studiedDays, day),
    due,
    fresh,
    minutes: estimateMinutes(Math.min(due, MAX_REVIEWS), fresh),
    newPerDay: perDay,
    studiedDays,
    cardsToday: days.find((row) => row.day === day)?.cards ?? 0,
    started,
    words,
  }
}

/** A session's cards: up to 100 due (most overdue first), then new ones. */
export async function getSessionCards(
  db: D1Database,
  who: Who,
): Promise<{ due: StudyCard[]; fresh: StudyCard[] }> {
  const orm = drizzle(db)
  const [due, { fresh: allowance }] = await Promise.all([
    orm
      .select(cardColumns)
      .from(cardStates)
      .innerJoin(
        cards,
        and(
          eq(cards.courseId, cardStates.courseId),
          eq(cards.id, cardStates.cardId),
        ),
      )
      .where(dueFilter(who))
      .orderBy(asc(cardStates.due))
      .limit(MAX_REVIEWS),
    freshAllowance(db, who),
  ])
  const fresh =
    allowance === 0
      ? []
      : await orm
          .select(cardColumns)
          .from(cards)
          .leftJoin(cardStates, stateOfCard(who.userId))
          .where(unseenFilter(who))
          .orderBy(asc(cards.position))
          .limit(allowance)
  return { due, fresh }
}

export type SavedReview = { rating: Rating; duplicate: boolean }

/**
 * Runs the scheduler and saves the new state and the review together.
 * A review id seen before changes nothing. Null if the card
 * doesn't exist or is hidden.
 */
export async function saveReview(
  db: D1Database,
  input: Who & {
    id: string
    cardId: string
    /** Again or Good, as the student chose. */
    grade: Grade
    /** What was typed; null when nothing was. */
    answer: string | null
    /** Whether the card asked the student to type. */
    quickCheck: boolean
    durationMs: number
  },
): Promise<SavedReview | null> {
  const orm = drizzle(db)
  const { userId, courseId, cardId, now } = input

  const earlier = await orm
    .select({ rating: reviews.rating })
    .from(reviews)
    .where(eq(reviews.id, input.id))
    .get()
  if (earlier) return { rating: earlier.rating as Rating, duplicate: true }

  const card = await orm
    .select({ id: cards.id })
    .from(cards)
    .where(
      and(
        eq(cards.courseId, courseId),
        eq(cards.id, cardId),
        eq(cards.hidden, false),
      ),
    )
    .get()
  if (!card) return null

  const key = and(
    eq(cardStates.userId, userId),
    eq(cardStates.courseId, courseId),
    eq(cardStates.cardId, cardId),
  )
  const stored = await orm.select().from(cardStates).where(key).get()
  const rating = input.grade === 'good' ? GOOD : AGAIN
  const next = await review(cardId, stored ?? null, rating, now)
  const day = localDay(now, input.timeZone)

  // The review goes first: if a retry races this save, its id clashes and
  // the whole batch (state included) is rolled back.
  await orm.batch([
    orm.insert(reviews).values({
      id: input.id,
      userId,
      courseId,
      cardId,
      reviewedAt: now,
      day,
      rating,
      answer: input.answer,
      quickCheck: input.quickCheck,
      durationMs: Math.round(
        Math.min(Math.max(input.durationMs, 0), MAX_DURATION_MS),
      ),
    }),
    orm
      .insert(cardStates)
      .values({ userId, courseId, cardId, ...next, firstDay: day })
      .onConflictDoUpdate({
        target: [cardStates.userId, cardStates.courseId, cardStates.cardId],
        set: next,
      }),
  ])
  return { rating, duplicate: false }
}
