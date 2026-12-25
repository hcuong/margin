// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { getPlatformProxy } from 'wrangler'
import { applyMigrations } from '#/lib/testing/cf-env'
import type { MarginEnv } from '#/lib/testing/cf-env'
import {
  formatSummary,
  missingTables,
  parseImportArgs,
  withRemoteBindings,
} from './cli'

describe('parseImportArgs', () => {
  it('resolves the folder against the base directory', () => {
    expect(parseImportArgs(['out/x'], '/r')).toEqual({
      folder: '/r/out/x',
      remote: false,
      yes: false,
    })
  })

  it('reads --remote and --yes in any position', () => {
    expect(parseImportArgs(['out/x', '--remote', '--yes'], '/r')).toEqual({
      folder: '/r/out/x',
      remote: true,
      yes: true,
    })
    expect(parseImportArgs(['--yes', 'out/x'], '/r')).toEqual({
      folder: '/r/out/x',
      remote: false,
      yes: true,
    })
  })

  it('keeps an absolute folder as it is', () => {
    expect(parseImportArgs(['/abs/x'], '/r')).toMatchObject({
      folder: '/abs/x',
    })
  })

  it('rejects a missing folder, extra folders and unknown flags', () => {
    expect(parseImportArgs([], '/r')).toHaveProperty('error')
    expect(parseImportArgs(['a', 'b'], '/r')).toHaveProperty('error')
    expect(parseImportArgs(['--bogus', 'a'], '/r')).toHaveProperty('error')
    expect(parseImportArgs(['--remote'], '/r')).toHaveProperty('error')
  })
})

describe('formatSummary', () => {
  const summary = {
    cardsAdded: 11,
    cardsUpdated: 22,
    cardsUnchanged: 33,
    cardsHidden: 44,
    mediaUploaded: 55,
    mediaExisting: 66,
  }

  it('shows every count and the target', () => {
    const local = formatSummary(summary, 'local')
    for (const n of ['11', '22', '33', '44', '55', '66']) {
      expect(local).toContain(n)
    }
    expect(local).toContain('local')
    expect(formatSummary(summary, 'remote')).toContain('remote')
  })
})

describe('missingTables', () => {
  let env: MarginEnv
  let dispose: () => Promise<void>

  beforeEach(async () => {
    const proxy = await getPlatformProxy<MarginEnv>({
      configPath: new URL('../../../wrangler.jsonc', import.meta.url).pathname,
      persist: false,
      remoteBindings: false,
    })
    env = proxy.env
    dispose = () => proxy.dispose()
  })
  afterEach(() => dispose())

  it('lists both tables on an unmigrated database', async () => {
    expect(await missingTables(env.DB)).toEqual(['courses', 'cards'])
  })

  it('checks the tables it is given', async () => {
    expect(await missingTables(env.DB, ['users'])).toEqual(['users'])
  })

  it('lists nothing once migrated', async () => {
    await applyMigrations(env.DB)
    expect(await missingTables(env.DB)).toEqual([])
    expect(await missingTables(env.DB, ['users', 'sessions'])).toEqual([])
  })
})

describe('withRemoteBindings', () => {
  it('marks the D1 and R2 bindings remote, without the local database’s ID', () => {
    const config = {
      name: 'margin-web',
      d1_databases: [
        {
          binding: 'DB',
          database_name: 'margin',
          preview_database_id: 'local',
        },
      ],
      r2_buckets: [{ binding: 'MEDIA', bucket_name: 'margin-media' }],
    }
    expect(withRemoteBindings(config)).toEqual({
      name: 'margin-web',
      d1_databases: [{ binding: 'DB', database_name: 'margin', remote: true }],
      r2_buckets: [
        { binding: 'MEDIA', bucket_name: 'margin-media', remote: true },
      ],
    })
    expect(config.d1_databases[0]).not.toHaveProperty('remote')
  })
})
