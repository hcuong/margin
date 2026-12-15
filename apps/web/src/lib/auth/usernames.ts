// Student usernames. Better Auth's username plugin only checks names on its
// own sign-up and update routes; we make accounts with the admin API, so
// these checks run first.

export const USERNAME_RULE =
  'Use 3–30 letters (a–z), digits, dots or underscores, starting with a letter or digit.'

export function normalizeUsername(value: string): string {
  return value.trim().toLowerCase()
}

export function isUsername(value: string): boolean {
  return /^[a-z0-9][a-z0-9._]{2,29}$/.test(value)
}

/**
 * Better Auth needs an email on every user. Students have none, so theirs
 * is on `.invalid`, which is reserved: nothing can ever be sent there.
 */
export function placeholderEmail(username: string): string {
  return `${username}@students.invalid`
}

/** `name` with the first number that makes it free: minh → minh2. */
export function suggestUsername(name: string, taken: Set<string>): string {
  for (let n = 2; ; n++) {
    const suffix = String(n)
    const candidate = `${name.slice(0, 30 - suffix.length)}${suffix}`
    if (!taken.has(candidate)) return candidate
  }
}
