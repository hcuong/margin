// Classes and their members. Plain functions on a D1 binding. Callers check
// who may do what (functions.ts); these just read and write.
import { and, asc, count, desc, eq, isNull } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import { classMembers, classes, courses, users } from '#/lib/db/schema'
import { makeJoinCode } from './codes'

export type TeacherClass = {
  id: string
  name: string
  courseId: string
  courseTitle: string
  joinCode: string
  joining: boolean
  studentCount: number
  createdAt: number
  archivedAt: number | null
}

export type ClassDetail = {
  id: string
  name: string
  teacherId: string
  teacherName: string
  courseId: string
  courseTitle: string
  joinCode: string
  joining: boolean
  archivedAt: number | null
}

export type Student = {
  userId: string
  name: string
  username: string | null
  joinedAt: number
}

export type ClassAtCode = {
  id: string
  name: string
  teacherName: string
  courseTitle: string
  joining: boolean
}

export type MyClass = {
  id: string
  name: string
  teacherName: string
  courseId: string
  courseTitle: string
}

const isClash = (error: unknown) =>
  /UNIQUE constraint failed: classes\.join_code/.test(
    String((error as { cause?: unknown }).cause ?? error),
  )

/** Runs `write` with fresh codes until one is free (clashes are rare). */
async function withFreeCode<T>(write: (code: string) => Promise<T>) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await write(makeJoinCode())
    } catch (error) {
      if (!isClash(error) || attempt >= 4) throw error
    }
  }
}

export async function createClass(
  db: D1Database,
  input: {
    teacherId: string
    name: string
    courseId: string
    now: number
  },
): Promise<{ id: string; joinCode: string }> {
  const id = crypto.randomUUID()
  return withFreeCode(async (joinCode) => {
    await drizzle(db).insert(classes).values({
      id,
      name: input.name.trim(),
      teacherId: input.teacherId,
      courseId: input.courseId,
      joinCode,
      createdAt: input.now,
    })
    return { id, joinCode }
  })
}

export async function listTeacherClasses(
  db: D1Database,
  teacherId: string,
): Promise<TeacherClass[]> {
  return drizzle(db)
    .select({
      id: classes.id,
      name: classes.name,
      courseId: classes.courseId,
      courseTitle: courses.title,
      joinCode: classes.joinCode,
      joining: classes.joining,
      studentCount: count(classMembers.userId),
      createdAt: classes.createdAt,
      archivedAt: classes.archivedAt,
    })
    .from(classes)
    .innerJoin(courses, eq(courses.id, classes.courseId))
    .leftJoin(classMembers, eq(classMembers.classId, classes.id))
    .where(eq(classes.teacherId, teacherId))
    .groupBy(classes.id)
    .orderBy(desc(classes.createdAt), classes.id)
}

export async function getClass(
  db: D1Database,
  classId: string,
): Promise<ClassDetail | null> {
  const found = await drizzle(db)
    .select({
      id: classes.id,
      name: classes.name,
      teacherId: classes.teacherId,
      teacherName: users.name,
      courseId: classes.courseId,
      courseTitle: courses.title,
      joinCode: classes.joinCode,
      joining: classes.joining,
      archivedAt: classes.archivedAt,
    })
    .from(classes)
    .innerJoin(courses, eq(courses.id, classes.courseId))
    .innerJoin(users, eq(users.id, classes.teacherId))
    .where(eq(classes.id, classId))
    .get()
  return found ?? null
}

export async function listStudents(
  db: D1Database,
  classId: string,
): Promise<Student[]> {
  return drizzle(db)
    .select({
      userId: users.id,
      name: users.name,
      username: users.username,
      joinedAt: classMembers.joinedAt,
    })
    .from(classMembers)
    .innerJoin(users, eq(users.id, classMembers.userId))
    .where(eq(classMembers.classId, classId))
    .orderBy(asc(users.name), users.id)
}

/** `code` as stored (see `readJoinCode`). */
export async function findClassByCode(
  db: D1Database,
  code: string,
): Promise<ClassAtCode | null> {
  const found = await drizzle(db)
    .select({
      id: classes.id,
      name: classes.name,
      teacherName: users.name,
      courseTitle: courses.title,
      joining: classes.joining,
    })
    .from(classes)
    .innerJoin(courses, eq(courses.id, classes.courseId))
    .innerJoin(users, eq(users.id, classes.teacherId))
    .where(eq(classes.joinCode, code))
    .get()
  return found ?? null
}

export async function joinClass(
  db: D1Database,
  input: { classId: string; userId: string; now: number },
): Promise<'joined' | 'already'> {
  const result = await drizzle(db)
    .insert(classMembers)
    .values({
      classId: input.classId,
      userId: input.userId,
      joinedAt: input.now,
    })
    .onConflictDoNothing()
  return result.meta.changes > 0 ? 'joined' : 'already'
}

/** Takes a student out of a class. Their account and progress stay. */
export async function removeStudent(
  db: D1Database,
  classId: string,
  userId: string,
): Promise<void> {
  await drizzle(db)
    .delete(classMembers)
    .where(
      and(eq(classMembers.classId, classId), eq(classMembers.userId, userId)),
    )
}

/** Does nothing to an archived class: its joining stays closed. */
export async function setJoining(
  db: D1Database,
  classId: string,
  joining: boolean,
): Promise<void> {
  await drizzle(db)
    .update(classes)
    .set({ joining })
    .where(and(eq(classes.id, classId), isNull(classes.archivedAt)))
}

export async function renameClass(
  db: D1Database,
  classId: string,
  name: string,
): Promise<void> {
  await drizzle(db)
    .update(classes)
    .set({ name: name.trim() })
    .where(eq(classes.id, classId))
}

/** Puts a class away and closes joining. Students stay and can still study. */
export async function archiveClass(
  db: D1Database,
  classId: string,
  now: number,
): Promise<void> {
  await drizzle(db)
    .update(classes)
    .set({ archivedAt: now, joining: false })
    .where(eq(classes.id, classId))
}

/** Joining stays closed until the teacher opens it. */
export async function restoreClass(
  db: D1Database,
  classId: string,
): Promise<void> {
  await drizzle(db)
    .update(classes)
    .set({ archivedAt: null })
    .where(eq(classes.id, classId))
}

/** Replaces the join code; the old one stops working at once. */
export async function newJoinCode(
  db: D1Database,
  classId: string,
): Promise<string> {
  return withFreeCode(async (joinCode) => {
    await drizzle(db)
      .update(classes)
      .set({ joinCode })
      .where(eq(classes.id, classId))
    return joinCode
  })
}

/** A student's classes, by name. */
export async function classesOf(
  db: D1Database,
  userId: string,
): Promise<MyClass[]> {
  return drizzle(db)
    .select({
      id: classes.id,
      name: classes.name,
      teacherName: users.name,
      courseId: classes.courseId,
      courseTitle: courses.title,
    })
    .from(classMembers)
    .innerJoin(classes, eq(classes.id, classMembers.classId))
    .innerJoin(courses, eq(courses.id, classes.courseId))
    .innerJoin(users, eq(users.id, classes.teacherId))
    .where(eq(classMembers.userId, userId))
    .orderBy(asc(classes.name), classes.id)
}

export async function isTeacherOf(
  db: D1Database,
  userId: string,
  classId: string,
): Promise<boolean> {
  const found = await drizzle(db)
    .select({ id: classes.id })
    .from(classes)
    .where(and(eq(classes.id, classId), eq(classes.teacherId, userId)))
    .get()
  return Boolean(found)
}

/** Whether `studentId` is in any class `teacherId` teaches. */
export async function isStudentOf(
  db: D1Database,
  teacherId: string,
  studentId: string,
): Promise<boolean> {
  const found = await drizzle(db)
    .select({ id: classes.id })
    .from(classMembers)
    .innerJoin(classes, eq(classes.id, classMembers.classId))
    .where(
      and(eq(classes.teacherId, teacherId), eq(classMembers.userId, studentId)),
    )
    .get()
  return Boolean(found)
}

/** What a password reset needs to know about a user. */
export async function userLogin(
  db: D1Database,
  userId: string,
): Promise<{ role: string; username: string | null; email: string } | null> {
  const found = await drizzle(db)
    .select({ role: users.role, username: users.username, email: users.email })
    .from(users)
    .where(eq(users.id, userId))
    .get()
  return found ? { ...found, role: found.role ?? '' } : null
}

/** Courses a teacher can pick. Test-only ones only when `withTestOnly`. */
export async function teachableCourses(
  db: D1Database,
  withTestOnly: boolean,
): Promise<{ id: string; title: string; testOnly: boolean }[]> {
  return drizzle(db)
    .select({
      id: courses.id,
      title: courses.title,
      testOnly: courses.testOnly,
    })
    .from(courses)
    .where(withTestOnly ? undefined : eq(courses.testOnly, false))
    .orderBy(asc(courses.title), courses.id)
}
