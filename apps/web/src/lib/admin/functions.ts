// Server functions behind the admin pages. Each checks for an admin itself:
// the route guard only decides where to send people, it is not the lock.
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { env } from 'cloudflare:workers'
import { z } from 'zod'
import { requireAdmin } from '#/lib/auth/access'
import { getAuth } from '#/lib/auth/worker'
import {
  getCard,
  getCourse,
  listCards,
  listCourses,
} from '#/lib/courses/browse'
import { listClasses } from '#/lib/classes/queries'
import { addTeacher, resetPassword, setTeacher } from './accounts'
import { giveClass, nextTeachers } from './class-teacher'
import { listPeople } from './people'

async function adminOnly() {
  const check = await requireAdmin(getAuth(), getRequest().headers)
  if (!check.ok) throw new Error('Only admins can do this.')
  return check.user
}

export const adminCourses = createServerFn({ method: 'GET' }).handler(
  async () => {
    await adminOnly()
    return listCourses(env.DB)
  },
)

export const adminCards = createServerFn({ method: 'GET' })
  .validator(
    z.object({
      courseId: z.string(),
      q: z.string().optional(),
      page: z.number().int().positive().optional(),
      hidden: z.boolean().optional(),
    }),
  )
  .handler(async ({ data }) => {
    await adminOnly()
    const course = await getCourse(env.DB, data.courseId)
    if (!course) return null
    const list = await listCards(env.DB, {
      courseId: data.courseId,
      q: data.q,
      page: data.page,
      showHidden: data.hidden,
    })
    return { course, ...list }
  })

export const adminCard = createServerFn({ method: 'GET' })
  .validator(
    z.object({
      courseId: z.string(),
      cardId: z.string(),
      hidden: z.boolean().optional(),
    }),
  )
  .handler(async ({ data }) => {
    await adminOnly()
    const course = await getCourse(env.DB, data.courseId)
    if (!course) return null
    const found = await getCard(env.DB, {
      courseId: data.courseId,
      cardId: data.cardId,
      showHidden: data.hidden,
    })
    if (!found) return null
    return { course, ...found }
  })

export const adminPeople = createServerFn({ method: 'GET' })
  .validator(
    z.object({
      q: z.string().optional(),
      role: z.enum(['teacher', 'student']).optional(),
      page: z.number().int().positive().optional(),
    }),
  )
  .handler(async ({ data }) => {
    await adminOnly()
    return listPeople(env.DB, data)
  })

/** Returns the temporary password, shown once. */
export const adminAddTeacher = createServerFn({ method: 'POST' })
  .validator(
    z.object({
      name: z.string().trim().min(1).max(80),
      email: z.string().trim().max(200).pipe(z.email()),
    }),
  )
  .handler(async ({ data }) => {
    await adminOnly()
    return { password: await addTeacher(getAuth(), data) }
  })

const userInput = z.object({ userId: z.string().min(1) })

/** Returns the temporary password, shown once. */
export const adminResetPassword = createServerFn({ method: 'POST' })
  .validator(userInput)
  .handler(async ({ data }) => {
    await adminOnly()
    return { password: await resetPassword(getAuth(), env.DB, data.userId) }
  })

export const adminSetTeacher = createServerFn({ method: 'POST' })
  .validator(userInput.extend({ teacher: z.boolean() }))
  .handler(async ({ data }) => {
    await adminOnly()
    await setTeacher(env.DB, data.userId, data.teacher)
  })

export const adminClasses = createServerFn({ method: 'GET' }).handler(
  async () => {
    await adminOnly()
    return listClasses(env.DB)
  },
)

const classInput = z.object({ classId: z.string().min(1) })

/** Who could take over the class, or null if there is no such class. */
export const adminNextTeachers = createServerFn({ method: 'GET' })
  .validator(classInput)
  .handler(async ({ data }) => {
    await adminOnly()
    return nextTeachers(env.DB, data.classId)
  })

export const adminGiveClass = createServerFn({ method: 'POST' })
  .validator(classInput.extend({ teacherId: z.string().min(1) }))
  .handler(async ({ data }) => {
    await adminOnly()
    await giveClass(env.DB, data.classId, data.teacherId)
  })
