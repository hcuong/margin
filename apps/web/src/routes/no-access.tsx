import { createFileRoute } from '@tanstack/react-router'
import { NoAccess } from '#/components/NoAccess'
import { useSignOut } from '#/components/useSignOut'
import { getViewer } from '#/lib/auth/functions'

export const Route = createFileRoute('/no-access')({
  beforeLoad: async () => ({ viewer: await getViewer() }),
  head: () => ({ meta: [{ title: 'No access · Margin' }] }),
  component: NoAccessRoute,
})

function NoAccessRoute() {
  const { viewer } = Route.useRouteContext()
  const signOut = useSignOut()
  return <NoAccess email={viewer?.email ?? null} onSignOut={signOut} />
}
