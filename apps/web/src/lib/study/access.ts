import { hasRole } from '#/lib/auth/roles'

/**
 * Whether `user` may study `courseId`. Admins only until classes decide who
 * studies what; then this becomes "is in a class using this course". Keeps
 * test-only courses away from students meanwhile.
 */
export function canStudy(user: { role: string }, courseId: string): boolean {
  void courseId
  return hasRole(user.role, 'admin')
}
