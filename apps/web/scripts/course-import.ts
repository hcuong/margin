import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  formatSummary,
  missingTables,
  parseImportArgs,
} from '../src/lib/courses/cli'
import { readCourseFolder } from '../src/lib/courses/folder'
import { importCourse } from '../src/lib/courses/import'
import { confirm, fail, openBindings } from './lib/terminal'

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

  const proxy = await openBindings(args.remote)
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
