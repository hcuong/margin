// The app's auth instance, inside the Worker. Not for scripts or tests: they
// call `createAuth` with their own bindings.
import { env } from 'cloudflare:workers'
import { createAuth } from './server'
import type { Auth } from './server'

let auth: Auth | undefined

export function getAuth(): Auth {
  auth ??= createAuth({
    db: env.DB,
    secret: env.BETTER_AUTH_SECRET,
    baseURL: env.BETTER_AUTH_URL,
  })
  return auth
}
