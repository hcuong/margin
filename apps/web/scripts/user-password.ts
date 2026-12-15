import { parseUserPasswordArgs } from '../src/lib/auth/cli'
import { setPassword } from '../src/lib/auth/users'
import { askNewPassword, confirm, fail } from './lib/terminal'
import { openAuth } from './user-auth'

async function main() {
  const args = parseUserPasswordArgs(process.argv.slice(2))
  if ('error' in args) fail(args.error)
  const target = args.remote ? 'Cloudflare (remote)' : 'local'

  const password = await askNewPassword()

  if (args.remote && !args.yes) {
    console.log(`User:   ${args.email}`)
    console.log(`Target: ${target}`)
    if (!(await confirm('Set this password on Cloudflare? [y/N] '))) {
      fail('Aborted.')
    }
  }

  const { auth, dispose } = await openAuth(args.remote)
  try {
    await setPassword(auth, args.email, password)
    console.log(
      `New password set for ${args.email} (${target}); signed out everywhere.`,
    )
  } finally {
    await dispose()
  }
}

main().catch((error: unknown) => {
  fail(error instanceof Error ? error.message : String(error))
})
