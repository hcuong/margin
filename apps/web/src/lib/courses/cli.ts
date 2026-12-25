import { resolve } from 'node:path'
import type { ImportSummary } from './import'

export type ImportArgs = { folder: string; remote: boolean; yes: boolean }

/** `<folder> [--remote] [--yes]`; the folder is resolved against `baseDir`. */
export function parseImportArgs(
  argv: string[],
  baseDir: string,
): ImportArgs | { error: string } {
  let remote = false
  let yes = false
  const folders: string[] = []
  for (const arg of argv) {
    if (arg === '--remote') remote = true
    else if (arg === '--yes') yes = true
    else if (arg.startsWith('--')) return { error: `unknown option: ${arg}` }
    else folders.push(arg)
  }
  if (folders.length !== 1) {
    return {
      error: 'usage: pnpm course:import <folder> [--remote] [--yes]',
    }
  }
  return { folder: resolve(baseDir, folders[0]), remote, yes }
}

export function formatSummary(
  s: ImportSummary,
  target: 'local' | 'remote',
): string {
  return [
    `Imported to ${target}:`,
    `  cards: ${s.cardsAdded} added, ${s.cardsUpdated} updated, ${s.cardsHidden} hidden, ${s.cardsUnchanged} unchanged`,
    `  media: ${s.mediaUploaded} uploaded, ${s.mediaExisting} already there`,
  ].join('\n')
}

const REQUIRED_TABLES = ['courses', 'cards']

/** Which of `tables` (by default the ones the import needs) are not in the database yet. */
export async function missingTables(
  db: D1Database,
  tables: string[] = REQUIRED_TABLES,
): Promise<string[]> {
  const { results } = await db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table'")
    .all<{ name: string }>()
  const present = new Set(results.map((row) => row.name))
  return tables.filter((name) => !present.has(name))
}

type RemoteTarget = { d1_databases?: object[]; r2_buckets?: object[] }

/** A copy of the wrangler config with the D1 and R2 bindings set to `remote`. */
export function withRemoteBindings<T extends RemoteTarget>(config: T): T {
  const mark = (list?: object[]) =>
    list?.map((binding) => {
      const marked: Record<string, unknown> = { ...binding, remote: true }
      // Names the local database; remote must use the real `database_id`.
      delete marked.preview_database_id
      return marked
    })
  return {
    ...config,
    ...(config.d1_databases && { d1_databases: mark(config.d1_databases) }),
    ...(config.r2_buckets && { r2_buckets: mark(config.r2_buckets) }),
  }
}
