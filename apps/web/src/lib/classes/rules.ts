// Small rules the class server functions use, kept apart so they can be
// tested without a Worker.
import { hasRole } from '#/lib/auth/roles'

export const MIN_NEW_PER_DAY = 1
export const MAX_NEW_PER_DAY = 50

/** The caller's IP, for rate limits. Local dev has no Cloudflare header. */
export function clientKey(headers: Headers): string {
  return (
    headers.get('cf-connecting-ip') ??
    headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    'local'
  )
}

/** Teachers reset only plain students: never a teacher's or admin's password. */
export function isOnlyStudent(role: string | null): boolean {
  if (role === null) return false
  return (
    hasRole(role, 'student') &&
    !hasRole(role, 'teacher') &&
    !hasRole(role, 'admin')
  )
}

/** Test-only courses are for teachers who are also admins. */
export function canPickCourse(
  role: string,
  course: { testOnly: boolean },
): boolean {
  return !course.testOnly || hasRole(role, 'admin')
}
