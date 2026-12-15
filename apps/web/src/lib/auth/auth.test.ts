// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createTestEnv } from '#/lib/testing/cf-env'
import { requireAdmin } from './access'
import { isRole } from './roles'
import { createAuth } from './server'
import type { Auth } from './server'
import {
  UsernameTakenError,
  createUser,
  findUser,
  setPassword,
  suggestFreeUsername,
} from './users'

const BASE_URL = 'http://localhost:3001'

let env: Awaited<ReturnType<typeof createTestEnv>>
let auth: Auth

beforeEach(async () => {
  env = await createTestEnv()
  auth = createAuth({
    db: env.env.DB,
    secret: 'test-secret-that-is-at-least-32-characters',
    baseURL: BASE_URL,
  })
})
afterEach(async () => {
  await env.dispose()
})

/** Signs in through the API and returns headers carrying the session cookie. */
async function signIn(email: string, password: string): Promise<Headers> {
  const { headers } = await auth.api.signInEmail({
    body: { email, password },
    returnHeaders: true,
  })
  const cookie = headers
    .getSetCookie()
    .map((c) => c.split(';')[0])
    .join('; ')
  return new Headers({ cookie })
}

/** A sign-in through the HTTP handler, as the browser does it. */
function signInRequest(email: string, password: string): Promise<Response> {
  return auth.handler(
    new Request(`${BASE_URL}/api/auth/sign-in/email`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: BASE_URL,
        'x-forwarded-for': '203.0.113.7',
      },
      body: JSON.stringify({ email, password }),
    }),
  )
}

const admin = {
  email: 'admin@example.com',
  name: 'Ada',
  password: 'correct horse',
  role: 'admin' as const,
}

describe('roles', () => {
  it('knows the three roles', () => {
    expect(['admin', 'teacher', 'student'].every(isRole)).toBe(true)
    expect(isRole('user')).toBe(false)
  })
})

describe('createUser', () => {
  it('creates a user who can sign in with that password', async () => {
    const user = await createUser(auth, admin)
    expect(user).toMatchObject({ email: 'admin@example.com', role: 'admin' })
    const headers = await signIn('admin@example.com', 'correct horse')
    const session = await auth.api.getSession({ headers })
    expect(session?.user.email).toBe('admin@example.com')
  })

  it('stores the email in lower case', async () => {
    await createUser(auth, { ...admin, email: 'Admin@Example.com' })
    await expect(
      signIn('admin@example.com', 'correct horse'),
    ).resolves.toBeDefined()
  })

  it('makes students unless told otherwise', async () => {
    const user = await createUser(auth, {
      email: 's@example.com',
      name: 'Sam',
      password: 'correct horse',
      role: 'student',
    })
    expect(user.role).toBe('student')
  })

  it('refuses an email that is already used', async () => {
    await createUser(auth, admin)
    await expect(createUser(auth, admin)).rejects.toThrow(/already exists/)
  })

  it('refuses a short password', async () => {
    await expect(
      createUser(auth, { ...admin, password: 'short' }),
    ).rejects.toThrow(/at least 8/)
  })
})

describe('sign-in', () => {
  it('fails with a wrong password', async () => {
    await createUser(auth, admin)
    await expect(signIn('admin@example.com', 'wrong horse')).rejects.toThrow()
  })

  it('has no sign-up', async () => {
    const response = await auth.handler(
      new Request(`${BASE_URL}/api/auth/sign-up/email`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: BASE_URL },
        body: JSON.stringify({
          email: 'new@example.com',
          password: 'correct horse',
          name: 'New',
        }),
      }),
    )
    expect(response.ok).toBe(false)
    await expect(signIn('new@example.com', 'correct horse')).rejects.toThrow()
  })

  it('limits repeated tries', async () => {
    await createUser(auth, admin)
    const statuses: number[] = []
    for (let i = 0; i < 7; i++) {
      statuses.push((await signInRequest(admin.email, 'wrong horse')).status)
    }
    expect(statuses.slice(0, 5)).not.toContain(429)
    expect(statuses.at(-1)).toBe(429)
    // The right password is refused too until the window passes.
    expect((await signInRequest(admin.email, admin.password)).status).toBe(429)
  })
})

describe('requireAdmin', () => {
  it('says signed-out without a session', async () => {
    expect(await requireAdmin(auth, new Headers())).toEqual({
      ok: false,
      reason: 'signed-out',
    })
  })

  it('says not-admin for a student', async () => {
    await createUser(auth, {
      email: 's@example.com',
      name: 'Sam',
      password: 'correct horse',
      role: 'student',
    })
    const headers = await signIn('s@example.com', 'correct horse')
    expect(await requireAdmin(auth, headers)).toEqual({
      ok: false,
      reason: 'not-admin',
    })
  })

  it('lets an admin in', async () => {
    await createUser(auth, admin)
    const headers = await signIn(admin.email, admin.password)
    const result = await requireAdmin(auth, headers)
    expect(result).toMatchObject({
      ok: true,
      user: { email: 'admin@example.com', role: 'admin' },
    })
  })
})

describe('setPassword', () => {
  it('swaps the password and signs the user out everywhere', async () => {
    await createUser(auth, admin)
    const oldSession = await signIn(admin.email, admin.password)

    await setPassword(auth, 'Admin@example.com', 'new battery staple')

    expect(await auth.api.getSession({ headers: oldSession })).toBeNull()
    await expect(signIn(admin.email, admin.password)).rejects.toThrow()
    await expect(
      signIn(admin.email, 'new battery staple'),
    ).resolves.toBeDefined()
  })

  it('refuses an unknown email', async () => {
    await expect(
      setPassword(auth, 'nobody@example.com', 'new battery staple'),
    ).rejects.toThrow(/no user/i)
  })

  it('refuses a short password', async () => {
    await createUser(auth, admin)
    await expect(setPassword(auth, admin.email, 'short')).rejects.toThrow(
      /at least 8/,
    )
  })
})

describe('usernames', () => {
  const student = {
    username: 'Minh.Nguyen',
    name: 'Nguyễn Minh',
    password: 'correct horse',
    role: 'student' as const,
  }

  async function signInByUsername(username: string, password: string) {
    const { headers } = await auth.api.signInUsername({
      body: { username, password },
      returnHeaders: true,
    })
    const cookie = headers
      .getSetCookie()
      .map((c) => c.split(';')[0])
      .join('; ')
    return new Headers({ cookie })
  }

  it('makes a student with a username and a placeholder email', async () => {
    const user = await createUser(auth, student)
    expect(user).toMatchObject({
      username: 'minh.nguyen',
      email: 'minh.nguyen@students.invalid',
      role: 'student',
    })
    const headers = await signInByUsername('MINH.NGUYEN', 'correct horse')
    const session = await auth.api.getSession({ headers })
    expect(session?.user.name).toBe('Nguyễn Minh')
  })

  it('refuses a bad or taken username', async () => {
    await expect(
      createUser(auth, { ...student, username: 'mi' }),
    ).rejects.toThrow(/3–30/)
    await createUser(auth, student)
    const error = await createUser(auth, student).catch((e: unknown) => e)
    expect(error).toBeInstanceOf(UsernameTakenError)
    expect((error as UsernameTakenError).suggestion).toBe('minh.nguyen2')
  })

  it('suggests the first free name', async () => {
    await createUser(auth, { ...student, username: 'minh' })
    await createUser(auth, { ...student, username: 'minh2' })
    expect(await suggestFreeUsername(auth, 'minh')).toBe('minh3')
  })

  it('makes staff with two roles', async () => {
    const user = await createUser(auth, {
      ...admin,
      role: ['admin', 'teacher'],
    })
    expect(user.role).toBe('admin,teacher')
  })

  it('finds users by username or email', async () => {
    await createUser(auth, student)
    await createUser(auth, admin)
    expect((await findUser(auth, ' Minh.Nguyen '))?.name).toBe('Nguyễn Minh')
    expect((await findUser(auth, 'ADMIN@example.com'))?.name).toBe('Ada')
    expect(await findUser(auth, 'nobody')).toBeNull()
  })

  it('sets a password by username', async () => {
    await createUser(auth, student)
    await setPassword(auth, 'minh.nguyen', 'new password!')
    await expect(
      signInByUsername('minh.nguyen', 'new password!'),
    ).resolves.toBeDefined()
  })

  it('has no username lookup endpoint', async () => {
    const response = await auth.handler(
      new Request(`${BASE_URL}/api/auth/is-username-available`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: BASE_URL },
        body: JSON.stringify({ username: 'minh.nguyen' }),
      }),
    )
    expect(response.status).toBe(404)
  })
})
