// Who may study a course, and how many new cards a day they get.
import { and, eq, max } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import { hasRole } from '#/lib/auth/roles'
import { classMembers, classes } from '#/lib/db/schema'

/** New cards a day without a class (admins trying a course). */
export const NEW_PER_DAY = 10

function memberClasses(userId: string, courseId: string) {
  return and(eq(classMembers.userId, userId), eq(classes.courseId, courseId))
}

/**
 * Admins may study any course; everyone else, the courses of the classes
 * they are in. Test-only courses reach students only through a class an
 * admin-teacher made.
 */
export async function canStudy(
  db: D1Database,
  user: { id: string; role: string },
  courseId: string,
): Promise<boolean> {
  if (hasRole(user.role, 'admin')) return true
  const found = await drizzle(db)
    .select({ id: classes.id })
    .from(classMembers)
    .innerJoin(classes, eq(classes.id, classMembers.classId))
    .where(memberClasses(user.id, courseId))
    .get()
  return Boolean(found)
}

/** The highest setting among the student's classes with this course. */
export async function newPerDay(
  db: D1Database,
  userId: string,
  courseId: string,
): Promise<number> {
  const [{ highest }] = await drizzle(db)
    .select({ highest: max(classes.newPerDay) })
    .from(classMembers)
    .innerJoin(classes, eq(classes.id, classMembers.classId))
    .where(memberClasses(userId, courseId))
  return highest ?? NEW_PER_DAY
}
