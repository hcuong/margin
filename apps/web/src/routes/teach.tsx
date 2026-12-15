import { Outlet, createFileRoute, redirect } from '@tanstack/react-router'
import { AppLayout, whoIs } from '#/components/AppLayout'
import { useSignOut } from '#/components/useSignOut'
import { getViewer } from '#/lib/auth/functions'
import { hasRole } from '#/lib/auth/roles'

export const Route = createFileRoute('/teach')({
  // Sends people to the right page. The teacher server functions check again.
  beforeLoad: async ({ location }) => {
    const viewer = await getViewer()
    if (!viewer) {
      throw redirect({ to: '/login', search: { redirect: location.href } })
    }
    if (!hasRole(viewer.role, 'teacher')) throw redirect({ to: '/no-access' })
    return { viewer }
  },
  head: () => ({ meta: [{ title: 'Teaching · Margin' }] }),
  component: TeachRoute,
})

function TeachRoute() {
  const { viewer } = Route.useRouteContext()
  const signOut = useSignOut()
  return (
    <AppLayout who={whoIs(viewer)} onSignOut={signOut}>
      <Outlet />
    </AppLayout>
  )
}
