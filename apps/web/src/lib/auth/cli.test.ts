import { describe, expect, it } from 'vitest'
import { parseUserCreateArgs, parseUserPasswordArgs } from './cli'

describe('parseUserCreateArgs', () => {
  it('reads the email and defaults to a local student', () => {
    expect(parseUserCreateArgs(['a@example.com'])).toEqual({
      email: 'a@example.com',
      roles: ['student'],
      remote: false,
      yes: false,
    })
  })

  it('reads --admin, --remote and --yes in any position', () => {
    expect(
      parseUserCreateArgs(['--remote', 'a@example.com', '--yes', '--admin']),
    ).toEqual({
      email: 'a@example.com',
      roles: ['admin'],
      remote: true,
      yes: true,
    })
  })

  it('reads --teacher, alone or with --admin', () => {
    expect(parseUserCreateArgs(['a@example.com', '--teacher'])).toMatchObject({
      roles: ['teacher'],
    })
    expect(
      parseUserCreateArgs(['--teacher', 'a@example.com', '--admin']),
    ).toMatchObject({ roles: ['admin', 'teacher'] })
  })

  it('needs exactly one email', () => {
    expect(parseUserCreateArgs([])).toEqual({
      error:
        'usage: pnpm user:create <email> [--admin] [--teacher] [--remote] [--yes]',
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
    expect(parseUserCreateArgs(['a@example.com', '--student'])).toEqual({
      error: 'unknown option: --student',
    })
  })
})

describe('parseUserPasswordArgs', () => {
  it('reads an email, --remote and --yes', () => {
    expect(parseUserPasswordArgs(['a@example.com', '--remote'])).toEqual({
      login: 'a@example.com',
      remote: true,
      yes: false,
    })
  })

  it('takes a username too', () => {
    expect(parseUserPasswordArgs(['minh'])).toMatchObject({ login: 'minh' })
  })

  it('has no --admin', () => {
    expect(parseUserPasswordArgs(['a@example.com', '--admin'])).toEqual({
      error: 'unknown option: --admin',
    })
  })

  it('needs an email or username', () => {
    expect(parseUserPasswordArgs([])).toEqual({
      error: 'usage: pnpm user:password <email-or-username> [--remote] [--yes]',
    })
  })
})
