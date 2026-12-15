import type { Role } from './roles'

type Target = { remote: boolean; yes: boolean }

export type UserCreateArgs = Target & { email: string; roles: Role[] }
export type UserPasswordArgs = Target & { login: string }

const looksLikeEmail = (value: string) => /^[^\s@]+@[^\s@]+$/.test(value)

function parse(
  argv: string[],
  options: string[],
  usage: string,
): { value: string; flags: Set<string> } | { error: string } {
  const flags = new Set<string>()
  const rest: string[] = []
  for (const arg of argv) {
    if (options.includes(arg)) flags.add(arg)
    else if (arg.startsWith('--')) return { error: `unknown option: ${arg}` }
    else rest.push(arg)
  }
  if (rest.length !== 1) return { error: `usage: ${usage}` }
  return { value: rest[0].trim(), flags }
}

/** `<email> [--admin] [--teacher] [--remote] [--yes]` */
export function parseUserCreateArgs(
  argv: string[],
): UserCreateArgs | { error: string } {
  const parsed = parse(
    argv,
    ['--admin', '--teacher', '--remote', '--yes'],
    'pnpm user:create <email> [--admin] [--teacher] [--remote] [--yes]',
  )
  if ('error' in parsed) return parsed
  const { value: email, flags } = parsed
  if (!looksLikeEmail(email)) return { error: `not an email address: ${email}` }
  const roles: Role[] = []
  if (flags.has('--admin')) roles.push('admin')
  if (flags.has('--teacher')) roles.push('teacher')
  return {
    email,
    roles: roles.length > 0 ? roles : ['student'],
    remote: flags.has('--remote'),
    yes: flags.has('--yes'),
  }
}

/** `<email-or-username> [--remote] [--yes]` */
export function parseUserPasswordArgs(
  argv: string[],
): UserPasswordArgs | { error: string } {
  const parsed = parse(
    argv,
    ['--remote', '--yes'],
    'pnpm user:password <email-or-username> [--remote] [--yes]',
  )
  if ('error' in parsed) return parsed
  const { value: login, flags } = parsed
  if (!login) return { error: 'an email or username is needed' }
  return { login, remote: flags.has('--remote'), yes: flags.has('--yes') }
}
