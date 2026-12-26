// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { drizzle } from 'drizzle-orm/d1'
import { createAuth } from '#/lib/auth/server'
import type { Auth } from '#/lib/auth/server'
import { createUser } from '#/lib/auth/users'
import { createClass, userLogin } from '#/lib/classes/queries'
import { courses } from '#/lib/db/schema'
import { createTestEnv } from '#/lib/testing/cf-env'
import { addTeacher, resetPassword, setTeacher } from './accounts'

let env: Awaited<ReturnType<typeof createTestEnv>>
let db: D1Database
let auth: Auth

beforeEach(async () => {
  env = await createTestEnv()
  db = env.env.DB
  auth = createAuth({
    db,
    secret: 'test-secret-that-is-at-least-32-characters',
    baseURL: 'http://localhost:3001',
  })
})
afterEach(() => env.dispose())

const PASSWORD = 'correct horse'
const signIn = (email: string, password: string) =>
  auth.api.signInEmail({ body: { email, password } })
const make = async (role: 'admin' | 'teacher' | 'student') =>
  (
    await createUser(auth, {
      name: `The ${role}`,
      password: PASSWORD,
      role,
      ...(role === 'student'
        ? { username: 'ngoc' }
        : { email: `${role}@example.com` }),
    })
  ).id
const roleOf = async (id: string) => (await userLogin(db, id))?.role

describe('addTeacher', () => {
  it('makes a teacher who can sign in with the password it gives', async () => {
    const password = await addTeacher(auth, {
      name: 'Phạm Thu Trang',
      email: 'Trang@Example.com',
    })
    const { user } = await signIn('trang@example.com', password)
    expect(user.name).toBe('Phạm Thu Trang')
    expect(await roleOf(user.id)).toBe('teacher')
  })

  it('refuses an email that has an account, and leaves that alone', async () => {
    await make('teacher')
    await expect(
      addTeacher(auth, { name: 'X', email: 'TEACHER@example.com' }),
    ).rejects.toThrow('teacher@example.com already has an account.')
    await signIn('teacher@example.com', PASSWORD)
  })
})

describe('resetPassword', () => {
  it('gives a teacher or a student a new password', async () => {
    const password = await resetPassword(auth, db, await make('teacher'))
    await signIn('teacher@example.com', password)
    await expect(signIn('teacher@example.com', PASSWORD)).rejects.toThrow()
    const student = await resetPassword(auth, db, await make('student'))
    await auth.api.signInUsername({
      body: { username: 'ngoc', password: student },
    })
  })

  it('never touches an admin', async () => {
    const id = await make('admin')
    await expect(resetPassword(auth, db, id)).rejects.toThrow(/script/)
    await expect(resetPassword(auth, db, 'nobody')).rejects.toThrow()
    await signIn('admin@example.com', PASSWORD)
  })
})

describe('setTeacher', () => {
  it('makes a student a teacher and back', async () => {
    const id = await make('student')
    await setTeacher(db, id, true)
    expect(await roleOf(id)).toBe('teacher')
    await setTeacher(db, id, false)
    expect(await roleOf(id)).toBe('student')
  })

  it('keeps the role of a teacher who still has classes', async () => {
    const id = await make('teacher')
    await drizzle(db).insert(courses).values({
      id: 'c',
      title: 'School Words 1',
      language: 'en',
      license: 'ours',
      testOnly: false,
      format: 1,
      importedAt: 1,
    })
    const add = (name: string) =>
      createClass(db, { teacherId: id, name, courseId: 'c', now: 1 })
    await add('7A2')
    await expect(setTeacher(db, id, false)).rejects.toThrow(
      'The teacher still has 1 class. Give it to another teacher first.',
    )
    await add('8B1')
    await expect(setTeacher(db, id, false)).rejects.toThrow(
      'The teacher still has 2 classes. Give them to another teacher first.',
    )
    expect(await roleOf(id)).toBe('teacher')
  })

  it('never touches an admin', async () => {
    const id = await make('admin')
    await expect(setTeacher(db, id, true)).rejects.toThrow(/script/)
    await expect(setTeacher(db, id, false)).rejects.toThrow(/script/)
    expect(await roleOf(id)).toBe('admin')
  })
})
