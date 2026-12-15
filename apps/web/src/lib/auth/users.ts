import type { Role } from './roles'
import type { Auth } from './server'
import {
  USERNAME_RULE,
  isUsername,
  normalizeUsername,
  placeholderEmail,
  suggestUsername,
} from './usernames'

/** Staff have an email; students have a username (and a placeholder email). */
export type NewUser = {
  email?: string
  username?: string
  name: string
  password: string
  role: Role | Role[]
}

export class UsernameTakenError extends Error {
  constructor(
    readonly username: string,
    readonly suggestion: string,
  ) {
    super(`The username ${username} is taken. Try ${suggestion}.`)
  }
}

async function checkPassword(auth: Auth, password: string) {
  const { minPasswordLength, maxPasswordLength } = (await auth.$context)
    .password.config
  if (password.length < minPasswordLength) {
    throw new Error(
      `The password must be at least ${minPasswordLength} characters.`,
    )
  }
  if (password.length > maxPasswordLength) {
    throw new Error(
      `The password must be at most ${maxPasswordLength} characters.`,
    )
  }
}

type FoundUser = { id: string; name: string; email: string }

async function findByUsername(
  auth: Auth,
  username: string,
): Promise<FoundUser | null> {
  const ctx = await auth.$context
  return ctx.adapter.findOne<FoundUser>({
    model: 'user',
    where: [{ field: 'username', value: username }],
  })
}

/** The first free `name2`, `name3`… */
export async function suggestFreeUsername(
  auth: Auth,
  name: string,
): Promise<string> {
  const taken = new Set([name])
  for (;;) {
    const candidate = suggestUsername(name, taken)
    if (!(await findByUsername(auth, candidate))) return candidate
    taken.add(candidate)
  }
}

/**
 * Creates a user. Used by `pnpm user:create` (staff, by email) and the join
 * page (students, by username).
 */
export async function createUser(auth: Auth, user: NewUser) {
  await checkPassword(auth, user.password)
  const ctx = await auth.$context
  let username: string | undefined
  if (user.username !== undefined) {
    username = normalizeUsername(user.username)
    if (!isUsername(username)) throw new Error(USERNAME_RULE)
    if (await findByUsername(auth, username)) {
      throw new UsernameTakenError(
        username,
        await suggestFreeUsername(auth, username),
      )
    }
  }
  const email = (user.email ?? (username ? placeholderEmail(username) : ''))
    .trim()
    .toLowerCase()
  if (!email) throw new Error('A user needs an email or a username.')
  if (await ctx.internalAdapter.findUserByEmail(email)) {
    throw new Error(`A user with the email ${email} already exists.`)
  }
  // Called without headers, so the admin plugin allows it as a server call.
  // The username plugin's checks don't run here: ours ran above.
  const { user: created } = await auth.api.createUser({
    body: {
      email,
      name: user.name.trim(),
      password: user.password,
      role: user.role,
      data: username ? { username, displayUsername: username } : {},
    },
  })
  return created as typeof created & { username?: string | null }
}

/** A user by email (if it has an @) or username, or null. */
export async function findUser(
  auth: Auth,
  login: string,
): Promise<FoundUser | null> {
  const value = login.trim().toLowerCase()
  if (value.includes('@')) {
    const ctx = await auth.$context
    const found = await ctx.internalAdapter.findUserByEmail(value)
    return found ? found.user : null
  }
  return findByUsername(auth, normalizeUsername(value))
}

/**
 * Sets a new password for the user with this email or username and signs
 * them out on every device. Used by `pnpm user:password` and teachers'
 * password resets.
 */
export async function setPassword(auth: Auth, login: string, password: string) {
  const user = await findUser(auth, login)
  if (!user) throw new Error(`No user has the email or username ${login}.`)
  await checkPassword(auth, password)
  const ctx = await auth.$context
  const hash = await ctx.password.hash(password)
  if (await ctx.internalAdapter.findCredentialAccount(user.id)) {
    await ctx.internalAdapter.updatePassword(user.id, hash)
  } else {
    await ctx.internalAdapter.linkAccount({
      providerId: 'credential',
      accountId: user.id,
      userId: user.id,
      password: hash,
    })
  }
  await ctx.internalAdapter.deleteUserSessions(user.id)
}
