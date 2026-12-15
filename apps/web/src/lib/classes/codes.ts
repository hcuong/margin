// Join codes: 8 characters, no look-alikes (0/O, 1/I/L), shown as ABCD-EFGH.
// 31^8 ≈ 850 billion codes; lookups are rate limited, so guessing is out.

export const JOIN_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
const LENGTH = 8

/** A random code, without bias (bytes past the last full alphabet are skipped). */
export function makeJoinCode(): string {
  const limit = 256 - (256 % JOIN_CODE_ALPHABET.length)
  let code = ''
  while (code.length < LENGTH) {
    for (const byte of crypto.getRandomValues(new Uint8Array(16))) {
      if (byte < limit && code.length < LENGTH) {
        code += JOIN_CODE_ALPHABET[byte % JOIN_CODE_ALPHABET.length]
      }
    }
  }
  return code
}

export function formatJoinCode(code: string): string {
  return `${code.slice(0, 4)}-${code.slice(4)}`
}

/**
 * A temporary password a teacher passes on after a reset: 8 characters from
 * the same alphabet, lower case, e.g. `k7m2-x9pq`.
 */
export function makeTemporaryPassword(): string {
  return formatJoinCode(makeJoinCode()).toLowerCase()
}

/** The stored form of what someone typed, or null if it can't be a code. */
export function readJoinCode(input: string): string | null {
  const code = input.toUpperCase().replace(/[\s-]/g, '')
  if (code.length !== LENGTH) return null
  return [...code].every((c) => JOIN_CODE_ALPHABET.includes(c)) ? code : null
}
