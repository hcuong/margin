// Server functions behind the study page. Each checks sign-in and access
// itself: the route guard only decides where to send people.
import { createServerFn } from '@tanstack/react-start'
import { getRequest } from '@tanstack/react-start/server'
import { env } from 'cloudflare:workers'
import { z } from 'zod'
import { getUser } from '#/lib/auth/access'
import { getAuth } from '#/lib/auth/worker'
import { isTimeZone } from '#/lib/learning/days'
import { canStudy } from './access'
import {
  getSessionCards,
  getStudyCourse,
  getToday,
  saveReview,
} from './queries'

const where = z.object({
  courseId: z.string().min(1),
  timeZone: z.string().refine(isTimeZone, 'Unknown time zone'),
})

async function signedIn() {
  const user = await getUser(getAuth(), getRequest().headers)
  if (!user) throw new Error('Sign in to study.')
  return user
}

async function studentOf(courseId: string) {
  const user = await signedIn()
  if (!(await canStudy(env.DB, user, courseId))) {
    throw new Error("You can't study this course.")
  }
  return user
}

/**
 * The course and today's counts; `'no-access'` if the user may not study it;
 * null for an unknown course.
 */
export const studyToday = createServerFn({ method: 'GET' })
  .validator(where)
  .handler(async ({ data }) => {
    const user = await signedIn()
    if (!(await canStudy(env.DB, user, data.courseId))) {
      return 'no-access' as const
    }
    const course = await getStudyCourse(env.DB, data.courseId)
    if (!course) return null
    const today = await getToday(env.DB, {
      userId: user.id,
      courseId: data.courseId,
      now: Date.now(),
      timeZone: data.timeZone,
    })
    return { course, today }
  })

/** A session's cards: due reviews, then today's new cards. */
export const studyCards = createServerFn({ method: 'GET' })
  .validator(where)
  .handler(async ({ data }) => {
    const user = await studentOf(data.courseId)
    return getSessionCards(env.DB, {
      userId: user.id,
      courseId: data.courseId,
      now: Date.now(),
      timeZone: data.timeZone,
    })
  })

/** Saves one answer, with the student's own grade. */
export const studySave = createServerFn({ method: 'POST' })
  .validator(
    where.extend({
      id: z.string().min(1).max(64),
      cardId: z.string().min(1),
      grade: z.enum(['good', 'again']),
      answer: z.string().max(200).nullable(),
      quickCheck: z.boolean(),
      durationMs: z.number().finite(),
    }),
  )
  .handler(async ({ data }) => {
    const user = await studentOf(data.courseId)
    const saved = await saveReview(env.DB, {
      ...data,
      userId: user.id,
      now: Date.now(),
    })
    if (!saved) throw new Error('That card is not in this course.')
    return saved
  })
