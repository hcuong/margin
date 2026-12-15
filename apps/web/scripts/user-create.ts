import { parseUserCreateArgs } from '../src/lib/auth/cli'
import { createUser } from '../src/lib/auth/users'
import { ask, askNewPassword, confirm, fail } from './lib/terminal'
import { openAuth } from './user-auth'

async function main() {
  const args = parseUserCreateArgs(process.argv.slice(2))
  if ('error' in args) fail(args.error)
  const target = args.remote ? 'Cloudflare (remote)' : 'local'

  const name = (await ask('Name: ')).trim()
  if (!name) fail('A name is needed.')
  const password = await askNewPassword()

  if (args.remote && !args.yes) {
    console.log(`User:   ${args.email} (${name}, ${args.roles.join(', ')})`)
    console.log(`Target: ${target}`)
    if (!(await confirm('Create this user on Cloudflare? [y/N] '))) {
      fail('Aborted.')
    }
  }

  const { auth, dispose } = await openAuth(args.remote)
  try {
    const user = await createUser(auth, {
      email: args.email,
      name,
      password,
      role: args.roles,
    })
    console.log(`Created ${user.role} ${user.email} (${target}).`)
  } finally {
    await dispose()
  }
}

main().catch((error: unknown) => {
  fail(error instanceof Error ? error.message : String(error))
})
