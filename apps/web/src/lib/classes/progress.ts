// Who in a class is studying. Plain functions on a D1 binding; callers check
// that the class is the teacher's (functions.ts).
import { and, countDistinct, eq, gte, lte, sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import { classMembers, reviews, users } from '#/lib/db/schema'
import { addDays, lastDays } from '#/lib/learning/days'
import type { CalendarDay } from '#/lib/learning/days'
import { listStudents } from './queries'
import type { Student } from './queries'

const DAYS = 7

export type StudentProgress = Student & {
  /** The last 7 days, oldest first, ending today. */
  days: CalendarDay[]
  /** Cards answered in those days; a card counts once a day. */
  cards: number
  /** The last day with a saved answer, however long ago; null if none. */
  lastDay: string | null
}

/**
 * Each student's study of the class's course, whether or not they had joined
 * yet. Those who have stopped come first: fewest days studied, then longest
 * since the last one, then fewest cards. `today` is the teacher's day.
 */
export async function classProgress(
  db: D1Database,
  {
    classId,
    courseId,
    today,
  }: { classId: string; courseId: string; today: string },
): Promise<StudentProgress[]> {
  const orm = drizzle(db)
  const [students, lasts, recent] = await Promise.all([
    listStudents(db, classId),
    // A subquery per student, so the index finds the last day directly
    // instead of reading every answer.
    orm
      .select({
        userId: users.id,
        lastDay: sql<string | null>`(
          select max(${reviews.day}) from ${reviews}
          where ${reviews.userId} = ${users.id}
            and ${reviews.courseId} = ${courseId}
        )`,
      })
      .from(classMembers)
      .innerJoin(users, eq(users.id, classMembers.userId))
      .where(eq(classMembers.classId, classId)),
    orm
      .select({
        userId: reviews.userId,
        day: reviews.day,
        cards: countDistinct(reviews.cardId),
      })
      .from(classMembers)
      .innerJoin(
        reviews,
        and(
          eq(reviews.userId, classMembers.userId),
          eq(reviews.courseId, courseId),
          gte(reviews.day, addDays(today, 1 - DAYS)),
          lte(reviews.day, today),
        ),
      )
      .where(eq(classMembers.classId, classId))
      .groupBy(reviews.userId, reviews.day),
  ])

  const lastDayOf = new Map(lasts.map((row) => [row.userId, row.lastDay]))
  return students
    .map((student) => {
      const rows = recent.filter((row) => row.userId === student.userId)
      const lastDay = lastDayOf.get(student.userId) ?? null
      return {
        ...student,
        days: lastDays(
          rows.map((row) => row.day),
          today,
          DAYS,
        ),
        cards: rows.reduce((sum, row) => sum + row.cards, 0),
        // A student in a time zone ahead may already be in tomorrow.
        lastDay: lastDay && lastDay > today ? today : lastDay,
      }
    })
    .sort(stoppedFirst)
}

const daysStudied = (student: StudentProgress) =>
  student.days.filter((day) => day.studied).length

/** Ties keep the order of `listStudents`, by name. */
function stoppedFirst(a: StudentProgress, b: StudentProgress): number {
  const last = (student: StudentProgress) => student.lastDay ?? ''
  return (
    daysStudied(a) - daysStudied(b) ||
    (last(a) < last(b) ? -1 : last(a) > last(b) ? 1 : 0) ||
    a.cards - b.cards
  )
}
