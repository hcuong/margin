import { describe, expect, it } from 'vitest'
import { parseUserCreateArgs, parseUserPasswordArgs } from './cli'

describe('parseUserCreateArgs', () => {
  it('reads the email and defaults to a local student', () => {
    expect(parseUserCreateArgs(['a@example.com'])).toEqual({
      email: 'a@example.com',
      role: 'student',
      remote: false,
      yes: false,
    })
  })

  it('reads --admin, --remote and --yes in any position', () => {
    expect(
      parseUserCreateArgs(['--remote', 'a@example.com', '--yes', '--admin']),
    ).toEqual({
      email: 'a@example.com',
      role: 'admin',
      remote: true,
      yes: true,
    })
  })

  it('needs exactly one email', () => {
    expect(parseUserCreateArgs([])).toEqual({
      error: 'usage: pnpm user:create <email> [--admin] [--remote] [--yes]',
    })
    expect(
      parseUserCreateArgs(['a@example.com', 'b@example.com']),
    ).toHaveProperty('error')
  })

  it('refuses something that is not an email', () => {
    expect(parseUserCreateArgs(['ada'])).toEqual({
      error: 'not an email address: ada',
    })
  })

  it('refuses unknown options', () => {
    expect(parseUserCreateArgs(['a@example.com', '--teacher'])).toEqual({
      error: 'unknown option: --teacher',
    })
  })
})

describe('parseUserPasswordArgs', () => {
  it('reads the email, --remote and --yes', () => {
    expect(parseUserPasswordArgs(['a@example.com', '--remote'])).toEqual({
      email: 'a@example.com',
      remote: true,
      yes: false,
    })
  })

  it('has no --admin', () => {
    expect(parseUserPasswordArgs(['a@example.com', '--admin'])).toEqual({
      error: 'unknown option: --admin',
    })
  })

  it('needs an email', () => {
    expect(parseUserPasswordArgs([])).toEqual({
      error: 'usage: pnpm user:password <email> [--remote] [--yes]',
    })
  })
})
