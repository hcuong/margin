import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createInterface } from 'node:readline/promises'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { experimental_readRawConfig, getPlatformProxy } from 'wrangler'
import {
  formatSummary,
  missingTables,
  parseImportArgs,
  withRemoteBindings,
} from '../src/lib/courses/cli'
import { readCourseFolder } from '../src/lib/courses/folder'
import { importCourse } from '../src/lib/courses/import'
import type { MarginEnv } from '../src/lib/testing/cf-env'

const webDir = fileURLToPath(new URL('../', import.meta.url))
const wranglerConfig = join(webDir, 'wrangler.jsonc')

function fail(message: string): never {
  console.error(message)
  process.exit(1)
}

/** Writes a copy of wrangler.jsonc with remote bindings; returns its path. */
async function writeRemoteConfig(): Promise<string> {
  const { rawConfig } = experimental_readRawConfig({ config: wranglerConfig })
  const dir = join(webDir, '.wrangler', 'tmp')
  await mkdir(dir, { recursive: true })
  const path = join(dir, 'remote.jsonc')
  await writeFile(path, JSON.stringify(withRemoteBindings(rawConfig), null, 2))
  return path
}

async function confirm(question: string): Promise<boolean> {
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  const answer = await rl.question(question)
  rl.close()
  return answer.trim().toLowerCase() === 'y'
}

async function main() {
  const args = parseImportArgs(
    process.argv.slice(2),
    process.env.INIT_CWD ?? process.cwd(),
  )
  if ('error' in args) fail(args.error)
  const target = args.remote ? 'remote' : 'local'

  const { course, problems } = await readCourseFolder(args.folder)
  if (problems.length > 0) {
    fail(
      [
        `${args.folder}: ${problems.length} problem(s)`,
        ...problems.map((p) => `  - ${p}`),
      ].join('\n'),
    )
  }

  if (args.remote && !args.yes) {
    console.log(`Course:   ${course.id} (${course.title})`)
    console.log(`Cards:    ${course.cards.length}`)
    console.log(`Test only: ${course.testOnly}`)
    console.log('Target:   Cloudflare (remote)')
    if (!(await confirm('Write to Cloudflare? [y/N] '))) fail('Aborted.')
  }

  const proxy = await getPlatformProxy<MarginEnv>({
    configPath: args.remote ? await writeRemoteConfig() : wranglerConfig,
    remoteBindings: args.remote,
  })
  try {
    const missing = await missingTables(proxy.env.DB)
    if (missing.length > 0) {
      throw new Error(
        `missing tables (${missing.join(', ')}): run \`pnpm db:migrate\` (or \`db:migrate:remote\`) first`,
      )
    }
    const summary = await importCourse(
      proxy.env,
      course,
      (name) => readFile(join(args.folder, 'media', name)),
      Date.now(),
      {
        onProgress: ({ uploaded, total }) => {
          if (uploaded % 100 === 0 || uploaded === total) {
            console.log(`media: ${uploaded}/${total} uploaded`)
          }
        },
      },
    )
    console.log(formatSummary(summary, target))
  } finally {
    await proxy.dispose()
  }
}

main().catch((error: unknown) => {
  fail(error instanceof Error ? error.message : String(error))
})
