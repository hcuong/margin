import { hasRole } from './roles'
import type { Auth } from './server'

export type AuthUser = {
  id: string
  email: string
  name: string
  role: string
  /** Students only; staff sign in with their email. */
  username: string | null
}

export type AdminCheck =
  | { ok: true; user: AuthUser }
  | { ok: false; reason: 'signed-out' | 'not-admin' }

/** The signed-in user from a request's cookies, or null. */
export async function getUser(
  auth: Auth,
  headers: Headers,
): Promise<AuthUser | null> {
  const session = await auth.api.getSession({ headers })
  if (!session) return null
  const { id, email, name, role, username } =
    session.user as typeof session.user & {
      username?: string | null
    }
  return { id, email, name, role: role ?? '', username: username ?? null }
}

/** Whether the request comes from a signed-in admin. Call it on the server. */
export async function requireAdmin(
  auth: Auth,
  headers: Headers,
): Promise<AdminCheck> {
  const user = await getUser(auth, headers)
  if (!user) return { ok: false, reason: 'signed-out' }
  if (!hasRole(user.role, 'admin')) return { ok: false, reason: 'not-admin' }
  return { ok: true, user }
}
