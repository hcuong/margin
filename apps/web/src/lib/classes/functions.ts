// Server functions behind the home, join and teacher pages. Each checks the
// caller itself. Only the join functions work signed out, and they are rate
// limited per IP.
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { env } from 'cloudflare:workers'
import { z } from 'zod'
import { getUser } from '#/lib/auth/access'
import { hasRole } from '#/lib/auth/roles'
import { USERNAME_RULE } from '#/lib/auth/usernames'
import { UsernameTakenError, createUser, setPassword } from '#/lib/auth/users'
import { getAuth } from '#/lib/auth/worker'
import { makeTemporaryPassword, readJoinCode } from './codes'
import {
  classesOf,
  createClass,
  findClassByCode,
  getClass,
  isStudentOf,
  isTeacherOf,
  joinClass,
  listStudents,
  listTeacherClasses,
  newJoinCode,
  removeStudent,
  setJoining,
  setNewPerDay,
  teachableCourses,
  userLogin,
} from './queries'
import {
  MAX_NEW_PER_DAY,
  MIN_NEW_PER_DAY,
  canPickCourse,
  clientKey,
  isOnlyStudent,
} from './rules'

const viewer = () => getUser(getAuth(), getRequest().headers)

async function teacher() {
  const user = await viewer()
  if (!user || !hasRole(user.role, 'teacher')) {
    throw new Error('Only teachers can do this.')
  }
  return user
}

async function teacherOf(classId: string) {
  const user = await teacher()
  if (!(await isTeacherOf(env.DB, user.id, classId))) {
    throw new Error('This is not your class.')
  }
  return user
}

async function limitJoins() {
  const { success } = await env.JOIN_LIMITER.limit({
    key: clientKey(getRequest().headers),
  })
  if (!success) throw new Error('Too many tries, wait a minute.')
}

// Home

export const homeData = createServerFn({ method: 'GET' }).handler(async () => {
  const user = await viewer()
  if (!user) return null
  return {
    viewer: user,
    classes: await classesOf(env.DB, user.id),
    isTeacher: hasRole(user.role, 'teacher'),
    isAdmin: hasRole(user.role, 'admin'),
  }
})

// Joining

export type CodeLookup =
  | { status: 'unknown' | 'closed' }
  | {
      status: 'open'
      name: string
      teacherName: string
      courseTitle: string
      member: boolean
    }

const codeInput = z.object({ code: z.string().max(40) })

async function openClass(code: string) {
  const stored = readJoinCode(code)
  const found = stored ? await findClassByCode(env.DB, stored) : null
  if (!found) return { status: 'unknown' as const }
  if (!found.joining) return { status: 'closed' as const }
  return { status: 'open' as const, found }
}

export const lookupCode = createServerFn({ method: 'GET' })
  .validator(codeInput)
  .handler(async ({ data }): Promise<CodeLookup> => {
    await limitJoins()
    const result = await openClass(data.code)
    if (result.status !== 'open') return result
    const user = await viewer()
    const mine = user ? await classesOf(env.DB, user.id) : []
    const { name, teacherName, courseTitle, id } = result.found
    return {
      status: 'open',
      name,
      teacherName,
      courseTitle,
      member: mine.some((c) => c.id === id),
    }
  })

/** Joins the signed-in user to the class with this code. */
export const joinWithCode = createServerFn({ method: 'POST' })
  .validator(codeInput)
  .handler(async ({ data }) => {
    await limitJoins()
    const user = await viewer()
    if (!user) throw new Error('Sign in to join.')
    const result = await openClass(data.code)
    if (result.status !== 'open') return { status: result.status }
    await joinClass(env.DB, {
      classId: result.found.id,
      userId: user.id,
      now: Date.now(),
    })
    return { status: 'joined' as const }
  })

export type NewStudentResult =
  | { status: 'joined'; username: string }
  | { status: 'unknown' | 'closed' }
  | { status: 'taken'; suggestion: string }
  | { status: 'invalid'; message: string }

/**
 * Makes a student account and joins it to the class, only with an open
 * code. The browser then signs in with the new username and password.
 */
export const joinAsNewStudent = createServerFn({ method: 'POST' })
  .validator(
    codeInput.extend({
      name: z.string().trim().min(1).max(80),
      username: z.string().max(40),
      password: z.string().max(200),
    }),
  )
  .handler(async ({ data }): Promise<NewStudentResult> => {
    await limitJoins()
    if (await viewer()) throw new Error('Sign out first.')
    const result = await openClass(data.code)
    if (result.status !== 'open') return { status: result.status }
    let user
    try {
      user = await createUser(getAuth(), {
        username: data.username,
        name: data.name,
        password: data.password,
        role: 'student',
      })
    } catch (error) {
      if (error instanceof UsernameTakenError) {
        return { status: 'taken', suggestion: error.suggestion }
      }
      const message = error instanceof Error ? error.message : USERNAME_RULE
      return { status: 'invalid', message }
    }
    await joinClass(env.DB, {
      classId: result.found.id,
      userId: user.id,
      now: Date.now(),
    })
    return { status: 'joined', username: user.username ?? data.username }
  })

// Teaching

export const teacherHome = createServerFn({ method: 'GET' }).handler(
  async () => {
    const user = await teacher()
    const [classes, courses] = await Promise.all([
      listTeacherClasses(env.DB, user.id),
      teachableCourses(env.DB, hasRole(user.role, 'admin')),
    ])
    return { classes, courses }
  },
)

const newPerDay = z.number().int().min(MIN_NEW_PER_DAY).max(MAX_NEW_PER_DAY)

export const createTeacherClass = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      name: z.string().trim().min(1).max(80),
      courseId: z.string().min(1),
      newPerDay,
    }),
  )
  .handler(async ({ data }) => {
    const user = await teacher()
    const courses = await teachableCourses(env.DB, true)
    const course = courses.find((c) => c.id === data.courseId)
    if (!course || !canPickCourse(user.role, course)) {
      throw new Error('That course is not available.')
    }
    return createClass(env.DB, {
      teacherId: user.id,
      name: data.name,
      courseId: data.courseId,
      newPerDay: data.newPerDay,
      now: Date.now(),
    })
  })

const classInput = z.object({ classId: z.string().min(1) })

/** The class and its students, or null if it isn't the caller's. */
export const teacherClass = createServerFn({ method: 'GET' })
  .validator(classInput)
  .handler(async ({ data }) => {
    const user = await teacher()
    const found = await getClass(env.DB, data.classId)
    if (!found || found.teacherId !== user.id) return null
    return {
      class: found,
      students: await listStudents(env.DB, data.classId),
    }
  })

export const updateClass = createServerFn({ method: 'POST' })
  .validator(
    classInput.extend({
      joining: z.boolean().optional(),
      newPerDay: newPerDay.optional(),
    }),
  )
  .handler(async ({ data }) => {
    await teacherOf(data.classId)
    if (data.joining !== undefined) {
      await setJoining(env.DB, data.classId, data.joining)
    }
    if (data.newPerDay !== undefined) {
      await setNewPerDay(env.DB, data.classId, data.newPerDay)
    }
  })

export const renewJoinCode = createServerFn({ method: 'POST' })
  .validator(classInput)
  .handler(async ({ data }) => {
    await teacherOf(data.classId)
    return newJoinCode(env.DB, data.classId)
  })

export const removeFromClass = createServerFn({ method: 'POST' })
  .validator(classInput.extend({ userId: z.string().min(1) }))
  .handler(async ({ data }) => {
    await teacherOf(data.classId)
    await removeStudent(env.DB, data.classId, data.userId)
  })

/**
 * Gives a student in one of the caller's classes a temporary password and
 * signs them out everywhere. Returns the password, shown once.
 */
export const resetStudentPassword = createServerFn({ method: 'POST' })
  .validator(z.object({ userId: z.string().min(1) }))
  .handler(async ({ data }) => {
    const user = await teacher()
    const student = await userLogin(env.DB, data.userId)
    if (
      !student ||
      !isOnlyStudent(student.role) ||
      !(await isStudentOf(env.DB, user.id, data.userId))
    ) {
      throw new Error('You can only reset passwords of your own students.')
    }
    const password = makeTemporaryPassword()
    await setPassword(getAuth(), student.username ?? student.email, password)
    return { password }
  })
