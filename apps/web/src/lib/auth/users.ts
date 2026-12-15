import type { Role } from './roles'
import type { Auth } from './server'

export type NewUser = {
  email: string
  name: string
  password: string
  role: Role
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

/** Creates a user with an email and password. Used by `pnpm user:create`. */
export async function createUser(auth: Auth, user: NewUser) {
  await checkPassword(auth, user.password)
  const ctx = await auth.$context
  const email = user.email.trim().toLowerCase()
  if (await ctx.internalAdapter.findUserByEmail(email)) {
    throw new Error(`A user with the email ${email} already exists.`)
  }
  // Called without headers, so the admin plugin allows it as a server call.
  const { user: created } = await auth.api.createUser({
    body: {
      email,
      name: user.name.trim(),
      password: user.password,
      role: user.role,
    },
  })
  return created
}

/**
 * Sets a new password for the user with this email and signs them out on every
 * device. Used by `pnpm user:password` until reset emails exist.
 */
export async function setPassword(auth: Auth, email: string, password: string) {
  const ctx = await auth.$context
  const found = await ctx.internalAdapter.findUserByEmail(
    email.trim().toLowerCase(),
  )
  if (!found) throw new Error(`No user has the email ${email}.`)
  await checkPassword(auth, password)
  const hash = await ctx.password.hash(password)
  if (await ctx.internalAdapter.findCredentialAccount(found.user.id)) {
    await ctx.internalAdapter.updatePassword(found.user.id, hash)
  } else {
    await ctx.internalAdapter.linkAccount({
      providerId: 'credential',
      accountId: found.user.id,
      userId: found.user.id,
      password: hash,
    })
  }
  await ctx.internalAdapter.deleteUserSessions(found.user.id)
}
