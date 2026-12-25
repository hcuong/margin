// What a student has chosen for a course.
import { and, eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import { studySettings } from '#/lib/db/schema'
import { DEFAULT_NEW_PER_DAY } from '#/lib/learning/new-words'

export async function newPerDay(
  db: D1Database,
  userId: string,
  courseId: string,
): Promise<number> {
  const chosen = await drizzle(db)
    .select({ newPerDay: studySettings.newPerDay })
    .from(studySettings)
    .where(
      and(
        eq(studySettings.userId, userId),
        eq(studySettings.courseId, courseId),
      ),
    )
    .get()
  return chosen?.newPerDay ?? DEFAULT_NEW_PER_DAY
}

export async function setNewPerDay(
  db: D1Database,
  userId: string,
  courseId: string,
  count: number,
): Promise<void> {
  await drizzle(db)
    .insert(studySettings)
    .values({ userId, courseId, newPerDay: count })
    .onConflictDoUpdate({
      target: [studySettings.userId, studySettings.courseId],
      set: { newPerDay: count },
    })
}
