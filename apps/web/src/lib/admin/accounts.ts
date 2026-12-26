// What an admin can change about an account. The caller checks for an admin
// (functions.ts). Admin accounts are never changed here, so no one can lock
// the admins out from the app; that takes the user scripts.
import { and, count, eq, notExists } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import { hasRole } from '#/lib/auth/roles'
import type { Auth } from '#/lib/auth/server'
import { createUser, findUser, setPassword } from '#/lib/auth/users'
import { makeTemporaryPassword } from '#/lib/classes/codes'
import { classes, users } from '#/lib/db/schema'

async function changeable(db: D1Database, userId: string) {
  const user = await drizzle(db)
    .select({
      name: users.name,
      role: users.role,
      username: users.username,
      email: users.email,
    })
    .from(users)
    .where(eq(users.id, userId))
    .get()
  if (!user) throw new Error('This account no longer exists.')
  if (hasRole(user.role, 'admin')) {
    throw new Error('Admin accounts are changed with the script.')
  }
  return user
}

/** Makes a teacher's account and returns its temporary password. */
export async function addTeacher(
  auth: Auth,
  input: { name: string; email: string },
): Promise<string> {
  const email = input.email.trim().toLowerCase()
  if (await findUser(auth, email)) {
    throw new Error(`${email} already has an account.`)
  }
  const password = makeTemporaryPassword()
  await createUser(auth, {
    name: input.name,
    email,
    password,
    role: 'teacher',
  })
  return password
}

/** Sets a temporary password, signs them out everywhere, and returns it. */
export async function resetPassword(
  auth: Auth,
  db: D1Database,
  userId: string,
): Promise<string> {
  const user = await changeable(db, userId)
  const password = makeTemporaryPassword()
  await setPassword(auth, user.username ?? user.email, password)
  return password
}

/** Makes someone a teacher, or a student again once they have no classes. */
export async function setTeacher(
  db: D1Database,
  userId: string,
  teacher: boolean,
): Promise<void> {
  const user = await changeable(db, userId)
  const orm = drizzle(db)
  if (teacher) {
    await orm.update(users).set({ role: 'teacher' }).where(eq(users.id, userId))
    return
  }
  const theirs = eq(classes.teacherId, userId)
  const result = await orm
    .update(users)
    .set({ role: 'student' })
    .where(
      and(
        eq(users.id, userId),
        notExists(orm.select({ id: classes.id }).from(classes).where(theirs)),
      ),
    )
  if (result.meta.changes > 0) return
  const found = await orm.select({ n: count() }).from(classes).where(theirs)
  const n = found[0].n
  throw new Error(
    `${user.name} still has ${n} ${n === 1 ? 'class' : 'classes'}. Give ${n === 1 ? 'it' : 'them'} to another teacher first.`,
  )
}
