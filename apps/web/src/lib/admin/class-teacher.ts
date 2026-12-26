// Giving a class to another teacher. The caller checks for an admin
// (functions.ts).
import { asc, eq, like } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import { hasRole } from '#/lib/auth/roles'
import { canPickCourse } from '#/lib/classes/rules'
import { classes, courses, users } from '#/lib/db/schema'

export type NextTeachers = {
  /** Whether the course is test only, which leaves out most teachers. */
  testOnly: boolean
  teachers: { id: string; name: string; login: string }[]
}

/**
 * Who could take over a class: every other teacher who could have picked its
 * course themselves. Otherwise a test-only course, which we may not give to
 * students, could reach a teacher who isn't an admin.
 */
export async function nextTeachers(
  db: D1Database,
  classId: string,
): Promise<NextTeachers | null> {
  const orm = drizzle(db)
  const found = await orm
    .select({ teacherId: classes.teacherId, testOnly: courses.testOnly })
    .from(classes)
    .innerJoin(courses, eq(courses.id, classes.courseId))
    .where(eq(classes.id, classId))
    .get()
  if (!found) return null
  const staff = await orm
    .select({
      id: users.id,
      name: users.name,
      username: users.username,
      email: users.email,
      role: users.role,
    })
    .from(users)
    .where(like(users.role, '%teacher%'))
    .orderBy(asc(users.name), users.id)
  return {
    testOnly: found.testOnly,
    teachers: staff
      .filter(
        ({ id, role }) =>
          id !== found.teacherId &&
          hasRole(role, 'teacher') &&
          canPickCourse(role ?? '', found),
      )
      .map(({ id, name, username, email }) => ({
        id,
        name,
        login: username ?? email,
      })),
  }
}

export async function giveClass(
  db: D1Database,
  classId: string,
  teacherId: string,
): Promise<void> {
  const next = await nextTeachers(db, classId)
  if (!next?.teachers.some((t) => t.id === teacherId)) {
    throw new Error("This teacher can't take this class.")
  }
  await drizzle(db)
    .update(classes)
    .set({ teacherId })
    .where(eq(classes.id, classId))
}
