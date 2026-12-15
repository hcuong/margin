// Signing in from the browser with a username or an email.
import { authClient } from './client'

export type SignInResult = 'ok' | 'wrong' | 'too-many' | 'error'

/** Has an @ → email sign-in; otherwise username sign-in. */
export async function signInWith(
  login: string,
  password: string,
): Promise<SignInResult> {
  const value = login.trim()
  const { error } = value.includes('@')
    ? await authClient.signIn.email({ email: value, password })
    : await authClient.signIn.username({ username: value, password })
  if (!error) return 'ok'
  if (error.status === 429) return 'too-many'
  // 401: wrong details; 400: not an email or username at all.
  if (error.status === 401 || error.status === 400) return 'wrong'
  return 'error'
}
