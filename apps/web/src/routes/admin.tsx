import { Outlet, createFileRoute, redirect } from '@tanstack/react-router'
import { AdminLayout } from '#/components/admin/AdminLayout'
import { useSignOut } from '#/components/useSignOut'
import { getViewer } from '#/lib/auth/functions'
import { hasRole } from '#/lib/auth/roles'

export const Route = createFileRoute('/admin')({
  // Sends people to the right page. The admin server functions check again.
  beforeLoad: async ({ location }) => {
    const viewer = await getViewer()
    if (!viewer) {
      throw redirect({ to: '/login', search: { redirect: location.href } })
    }
    if (!hasRole(viewer.role, 'admin')) throw redirect({ to: '/no-access' })
    return { viewer }
  },
  head: () => ({ meta: [{ title: 'Admin · Margin' }] }),
  component: AdminRoute,
})

function AdminRoute() {
  const { viewer } = Route.useRouteContext()
  const signOut = useSignOut()
  return (
    <AdminLayout email={viewer.email} onSignOut={signOut}>
      <Outlet />
    </AdminLayout>
  )
}
