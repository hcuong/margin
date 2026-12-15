import { readFile, readdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { getPlatformProxy } from 'wrangler'

export type MarginEnv = { DB: D1Database; MEDIA: R2Bucket }

const webDir = fileURLToPath(new URL('../../../', import.meta.url))
const migrationsDir = `${webDir}migrations`

/** Runs every `migrations/*.sql` file, in name order, against `db`. */
export async function applyMigrations(db: D1Database): Promise<void> {
  const files = (await readdir(migrationsDir))
    .filter((name) => name.endsWith('.sql'))
    .sort()
  for (const file of files) {
    const sql = await readFile(`${migrationsDir}/${file}`, 'utf8')
    for (const statement of sql.split('--> statement-breakpoint')) {
      if (statement.trim()) await db.prepare(statement).run()
    }
  }
}

/** A throwaway in-memory D1 + R2 (via wrangler's local runtime), migrated. */
export async function createTestEnv(): Promise<{
  env: MarginEnv
  dispose: () => Promise<void>
}> {
  const proxy = await getPlatformProxy<MarginEnv>({
    configPath: `${webDir}wrangler.jsonc`,
    persist: false,
    remoteBindings: false,
  })
  await applyMigrations(proxy.env.DB)
  return { env: proxy.env, dispose: () => proxy.dispose() }
}
