import { createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import { LoginForm } from '#/components/LoginForm'
import type { SignInResult } from '#/components/LoginForm'
import { authClient } from '#/lib/auth/client'
import { getViewer } from '#/lib/auth/functions'
import { safeRedirect } from '#/lib/auth/redirect'

export const Route = createFileRoute('/login')({
  validateSearch: (search): { redirect?: string } =>
    typeof search.redirect === 'string' ? { redirect: search.redirect } : {},
  beforeLoad: async ({ search }) => {
    if (await getViewer()) {
      throw redirect({ href: safeRedirect(search.redirect) })
    }
  },
  head: () => ({ meta: [{ title: 'Sign in · Margin' }] }),
  component: LoginRoute,
})

async function signIn(email: string, password: string): Promise<SignInResult> {
  const { error } = await authClient.signIn.email({ email, password })
  if (!error) return 'ok'
  if (error.status === 429) return 'too-many'
  // 401: wrong email or password; 400: not an email address at all.
  if (error.status === 401 || error.status === 400) return 'wrong'
  return 'error'
}

function LoginRoute() {
  const { redirect: target } = Route.useSearch()
  const router = useRouter()
  return (
    <LoginForm
      onSignIn={signIn}
      onSignedIn={() => {
        void router
          .invalidate()
          .then(() => router.navigate({ href: safeRedirect(target) }))
      }}
    />
  )
}
