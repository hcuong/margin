import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { admin } from 'better-auth/plugins/admin'
import { adminAc, userAc } from 'better-auth/plugins/admin/access'
import { drizzle } from 'drizzle-orm/d1'
import { DEFAULT_ROLE } from './roles'
import * as schema from './schema'

export type AuthConfig = {
  db: D1Database
  /** `BETTER_AUTH_SECRET`: at least 32 characters. */
  secret: string
  /** `BETTER_AUTH_URL`: where the app is served, e.g. `http://localhost:3001`. */
  baseURL: string
}

/**
 * The Better Auth instance. The Worker, the user scripts and the tests all
 * build it here, so they hash passwords and read sessions the same way.
 */
export function createAuth({ db, secret, baseURL }: AuthConfig) {
  return betterAuth({
    secret,
    baseURL,
    database: drizzleAdapter(drizzle(db, { schema }), {
      provider: 'sqlite',
      usePlural: true,
      schema,
    }),
    emailAndPassword: {
      enabled: true,
      // Accounts are made with `pnpm user:create`, never from the app.
      disableSignUp: true,
    },
    rateLimit: {
      // On in dev too, so it gets exercised. Stored in D1: memory limits
      // don't hold across Worker isolates.
      enabled: true,
      storage: 'database',
      customRules: { '/sign-in/email': { window: 60, max: 5 } },
    },
    advanced: {
      ipAddress: { ipAddressHeaders: ['cf-connecting-ip', 'x-forwarded-for'] },
    },
    plugins: [
      admin({
        defaultRole: DEFAULT_ROLE,
        adminRoles: ['admin'],
        roles: { admin: adminAc, teacher: userAc, student: userAc },
      }),
    ],
  })
}

export type Auth = ReturnType<typeof createAuth>
