// The auth instance the user scripts use, on local or remote bindings.
import { randomBytes } from 'node:crypto'
import { missingTables } from '../src/lib/courses/cli'
import { createAuth } from '../src/lib/auth/server'
import { openBindings } from './lib/terminal'

const AUTH_TABLES = ['users', 'accounts', 'sessions']

export async function openAuth(remote: boolean) {
  const bindings = await openBindings(remote)
  const missing = await missingTables(bindings.env.DB, AUTH_TABLES)
  if (missing.length > 0) {
    await bindings.dispose()
    throw new Error(
      `missing tables (${missing.join(', ')}): run \`pnpm db:migrate\` (or \`db:migrate:remote\`) first`,
    )
  }
  const auth = createAuth({
    db: bindings.env.DB,
    // The scripts never sign anyone in, so no cookie is ever made with this
    // secret; password hashes don't use it.
    secret: randomBytes(32).toString('base64'),
    baseURL: 'http://localhost',
  })
  return { auth, dispose: () => bindings.dispose() }
}
