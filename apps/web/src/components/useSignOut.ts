import { useRouter } from '@tanstack/react-router'
import { authClient } from '#/lib/auth/client'

/** Signs out, then shows the sign-in page. */
export function useSignOut() {
  const router = useRouter()
  return () => {
    void authClient.signOut().then(async () => {
      await router.invalidate()
      await router.navigate({ to: '/login' })
    })
  }
}
