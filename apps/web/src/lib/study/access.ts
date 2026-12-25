// Who may study a course.
import { and, eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import { hasRole } from '#/lib/auth/roles'
import { classMembers, classes } from '#/lib/db/schema'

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
    .where(
      and(eq(classMembers.userId, user.id), eq(classes.courseId, courseId)),
    )
    .get()
  return Boolean(found)
}
