export const ROLES = ['admin', 'teacher', 'student'] as const

export type Role = (typeof ROLES)[number]

export const DEFAULT_ROLE: Role = 'student'

export function isRole(value: unknown): value is Role {
  return ROLES.includes(value as Role)
}

/** Whether a stored role value (comma-separated, as Better Auth keeps it) has `role`. */
export function hasRole(stored: string | null | undefined, role: Role) {
  return (stored ?? '').split(',').includes(role)
}
