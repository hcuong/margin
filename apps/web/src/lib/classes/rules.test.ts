import { describe, expect, it } from 'vitest'
import {
  canManageClass,
  canPickCourse,
  clientKey,
  isOnlyStudent,
} from './rules'

describe('clientKey', () => {
  it('prefers Cloudflare’s header, then the first forwarded address', () => {
    expect(
      clientKey(
        new Headers({
          'cf-connecting-ip': '203.0.113.7',
          'x-forwarded-for': '198.51.100.1',
        }),
      ),
    ).toBe('203.0.113.7')
    expect(
      clientKey(new Headers({ 'x-forwarded-for': '198.51.100.1, 10.0.0.1' })),
    ).toBe('198.51.100.1')
    expect(clientKey(new Headers())).toBe('local')
  })
})

describe('isOnlyStudent', () => {
  it('is true only for plain students', () => {
    expect(isOnlyStudent('student')).toBe(true)
    expect(isOnlyStudent('student,teacher')).toBe(false)
    expect(isOnlyStudent('admin')).toBe(false)
    expect(isOnlyStudent('teacher')).toBe(false)
    expect(isOnlyStudent('')).toBe(false)
    expect(isOnlyStudent(null)).toBe(false)
  })
})

describe('canManageClass', () => {
  it('is for its teacher and admins', () => {
    const own = { teacherId: 't1' }
    expect(canManageClass({ id: 't1', role: 'teacher' }, own)).toBe(true)
    expect(canManageClass({ id: 't2', role: 'teacher' }, own)).toBe(false)
    expect(canManageClass({ id: 'a1', role: 'admin' }, own)).toBe(true)
    // Someone whose teacher role was taken away.
    expect(canManageClass({ id: 't1', role: 'student' }, own)).toBe(false)
  })
})

describe('canPickCourse', () => {
  it('keeps test-only courses for admins', () => {
    expect(canPickCourse('teacher', { testOnly: false })).toBe(true)
    expect(canPickCourse('teacher', { testOnly: true })).toBe(false)
    expect(canPickCourse('admin,teacher', { testOnly: true })).toBe(true)
  })
})
