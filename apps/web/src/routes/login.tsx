import { createFileRoute, redirect, useRouter } from '@tanstack/react-router'
import { LoginForm } from '#/components/LoginForm'
import { getViewer } from '#/lib/auth/functions'
import { safeRedirect } from '#/lib/auth/redirect'
import { signInWith } from '#/lib/auth/sign-in'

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

function LoginRoute() {
  const { redirect: target } = Route.useSearch()
  const router = useRouter()
  return (
    <LoginForm
      onSignIn={signInWith}
      onSignedIn={() => {
        void router
          .invalidate()
          .then(() => router.navigate({ href: safeRedirect(target) }))
      }}
    />
  )
}
