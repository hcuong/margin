// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { drizzle } from 'drizzle-orm/d1'
import {
  createClass,
  getClass,
  joinClass,
  listStudents,
} from '#/lib/classes/queries'
import { courses, users } from '#/lib/db/schema'
import { createTestEnv } from '#/lib/testing/cf-env'
import { giveClass, nextTeachers } from './class-teacher'

let env: Awaited<ReturnType<typeof createTestEnv>>
let db: D1Database

const user = (id: string, role: string) => ({
  id,
  name: `Name ${id}`,
  email: `${id}@example.com`,
  role,
})

beforeEach(async () => {
  env = await createTestEnv()
  db = env.env.DB
  await drizzle(db)
    .insert(users)
    .values([
      user('hang', 'teacher'),
      user('huy', 'teacher'),
      user('both', 'admin,teacher'),
      user('admin', 'admin'),
      user('ngoc', 'student'),
    ])
  await drizzle(db)
    .insert(courses)
    .values(
      ['real', 'test'].map((id) => ({
        id,
        title: id,
        language: 'en',
        license: 'x',
        testOnly: id === 'test',
        format: 1,
        importedAt: 1,
      })),
    )
})
afterEach(() => env.dispose())

const make = async (courseId: string, teacherId = 'hang') =>
  (await createClass(db, { teacherId, name: '7A2', courseId, now: 1 })).id
const nextIds = async (classId: string) =>
  (await nextTeachers(db, classId))?.teachers.map((t) => t.id)

describe('giving a class to another teacher', () => {
  it('offers every other teacher, and only teachers', async () => {
    expect(await nextIds(await make('real'))).toEqual(['both', 'huy'])
    expect(await nextTeachers(db, 'nope')).toBeNull()
  })

  it('offers a test-only course only to teachers who are admins', async () => {
    const id = await make('test', 'both')
    expect(await nextTeachers(db, id)).toEqual({ testOnly: true, teachers: [] })
    expect(await nextIds(await make('test'))).toEqual(['both'])
  })

  it('moves the class with its students', async () => {
    const id = await make('real')
    await joinClass(db, { classId: id, userId: 'ngoc', now: 1 })
    await giveClass(db, id, 'huy')
    expect((await getClass(db, id))?.teacherId).toBe('huy')
    expect(await listStudents(db, id)).toHaveLength(1)
  })

  it('refuses anyone it would not offer', async () => {
    const real = await make('real')
    const test = await make('test', 'both')
    for (const [classId, teacherId] of [
      [real, 'ngoc'],
      [real, 'admin'],
      [real, 'nobody'],
      [test, 'huy'],
      ['nope', 'huy'],
    ]) {
      await expect(giveClass(db, classId, teacherId)).rejects.toThrow(
        "This teacher can't take this class.",
      )
    }
    expect((await getClass(db, test))?.teacherId).toBe('both')
  })
})
