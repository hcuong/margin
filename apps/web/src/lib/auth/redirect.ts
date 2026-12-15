/**
 * Where to go after signing in: `value` if it is a path on this site, else
 * `/admin`. Stops `/login?redirect=https://evil.example` sending people away.
 */
export function safeRedirect(value: unknown): string {
  if (typeof value !== 'string') return '/admin'
  const local =
    value.startsWith('/') &&
    !value.startsWith('//') &&
    !value.startsWith('/\\') &&
    // eslint-disable-next-line no-control-regex
    !/[\u0000-\u001f]/.test(value)
  return local ? value : '/admin'
}
