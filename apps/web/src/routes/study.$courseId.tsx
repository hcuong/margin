import {
  createFileRoute,
  notFound,
  redirect,
  useRouter,
} from '@tanstack/react-router'
import { AppLayout, whoIs } from '#/components/AppLayout'
import { StudyPage } from '#/components/study/StudyPage'
import { useSignOut } from '#/components/useSignOut'
import { getViewer } from '#/lib/auth/functions'
import {
  studyCards,
  studySave,
  studySetNewPerDay,
  studyToday,
} from '#/lib/study/functions'

const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone

export const Route = createFileRoute('/study/$courseId')({
  // Rendered in the browser only: days depend on the student's time zone.
  ssr: false,
  // Sends signed-out people to sign in. Access is checked on the server.
  beforeLoad: async ({ location }) => {
    const viewer = await getViewer()
    if (!viewer) {
      throw redirect({ to: '/login', search: { redirect: location.href } })
    }
    return { viewer }
  },
  loader: async ({ params }) => {
    const data = await studyToday({
      data: { courseId: params.courseId, timeZone: timeZone() },
    })
    if (data === 'no-access') throw redirect({ to: '/no-access' })
    if (!data) throw notFound()
    return data
  },
  head: ({ loaderData }) => ({
    meta: [{ title: `${loaderData?.course.title ?? 'Study'} · Margin` }],
  }),
  component: StudyRoute,
})

function StudyRoute() {
  const { course, today } = Route.useLoaderData()
  const { viewer } = Route.useRouteContext()
  const router = useRouter()
  const signOut = useSignOut()
  const where = { courseId: course.id, timeZone: timeZone() }
  return (
    <StudyPage
      course={course}
      today={today}
      loadCards={() => studyCards({ data: where })}
      save={(review) => studySave({ data: { ...where, ...review } })}
      onNewPerDay={async (newPerDay) => {
        await studySetNewPerDay({ data: { courseId: course.id, newPerDay } })
        await router.invalidate()
      }}
      onFinished={() => void router.invalidate()}
      layout={(page) => (
        <AppLayout who={whoIs(viewer)} onSignOut={signOut}>
          {page}
        </AppLayout>
      )}
    />
  )
}
