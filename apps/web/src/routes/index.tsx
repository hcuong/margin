import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { AppLayout, whoIs } from '#/components/AppLayout'
import { Home } from '#/components/Home'
import { HomePage } from '#/components/classes/HomePage'
import { useSignOut } from '#/components/useSignOut'
import { homeData } from '#/lib/classes/functions'

export const Route = createFileRoute('/')({
  loader: () => homeData(),
  component: HomeRoute,
})

function HomeRoute() {
  const data = Route.useLoaderData()
  const navigate = useNavigate()
  const signOut = useSignOut()
  if (!data) return <Home />
  return (
    <AppLayout who={whoIs(data.viewer)} onSignOut={signOut}>
      <HomePage
        classes={data.classes}
        isTeacher={data.isTeacher}
        isAdmin={data.isAdmin}
        onJoinCode={(code) =>
          void navigate({ to: '/join/$code', params: { code } })
        }
      />
    </AppLayout>
  )
}
