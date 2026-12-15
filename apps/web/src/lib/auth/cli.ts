import type { Role } from './roles'

type Target = { remote: boolean; yes: boolean }

export type UserCreateArgs = Target & { email: string; role: Role }
export type UserPasswordArgs = Target & { email: string }

const looksLikeEmail = (value: string) => /^[^\s@]+@[^\s@]+$/.test(value)

function parse(
  argv: string[],
  options: string[],
  usage: string,
): { email: string; flags: Set<string> } | { error: string } {
  const flags = new Set<string>()
  const rest: string[] = []
  for (const arg of argv) {
    if (options.includes(arg)) flags.add(arg)
    else if (arg.startsWith('--')) return { error: `unknown option: ${arg}` }
    else rest.push(arg)
  }
  if (rest.length !== 1) return { error: `usage: ${usage}` }
  const email = rest[0].trim()
  if (!looksLikeEmail(email)) return { error: `not an email address: ${email}` }
  return { email, flags }
}

/** `<email> [--admin] [--remote] [--yes]` */
export function parseUserCreateArgs(
  argv: string[],
): UserCreateArgs | { error: string } {
  const parsed = parse(
    argv,
    ['--admin', '--remote', '--yes'],
    'pnpm user:create <email> [--admin] [--remote] [--yes]',
  )
  if ('error' in parsed) return parsed
  const { email, flags } = parsed
  return {
    email,
    role: flags.has('--admin') ? 'admin' : 'student',
    remote: flags.has('--remote'),
    yes: flags.has('--yes'),
  }
}

/** `<email> [--remote] [--yes]` */
export function parseUserPasswordArgs(
  argv: string[],
): UserPasswordArgs | { error: string } {
  const parsed = parse(
    argv,
    ['--remote', '--yes'],
    'pnpm user:password <email> [--remote] [--yes]',
  )
  if ('error' in parsed) return parsed
  const { email, flags } = parsed
  return { email, remote: flags.has('--remote'), yes: flags.has('--yes') }
}
