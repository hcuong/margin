import {
  createFileRoute,
  notFound,
  redirect,
  useRouter,
} from '@tanstack/react-router'
import { StudyLayout } from '#/components/study/StudyLayout'
import { StudyPage } from '#/components/study/StudyPage'
import { useSignOut } from '#/components/useSignOut'
import { getViewer } from '#/lib/auth/functions'
import { canStudy } from '#/lib/study/access'
import { studyCards, studySave, studyToday } from '#/lib/study/functions'

const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone

export const Route = createFileRoute('/study/$courseId')({
  // Rendered in the browser only: days depend on the student's time zone.
  ssr: false,
  // Sends people to the right page. The study server functions check again.
  beforeLoad: async ({ location, params }) => {
    const viewer = await getViewer()
    if (!viewer) {
      throw redirect({ to: '/login', search: { redirect: location.href } })
    }
    if (!canStudy(viewer, params.courseId)) throw redirect({ to: '/no-access' })
    return { viewer }
  },
  loader: async ({ params }) => {
    const data = await studyToday({
      data: { courseId: params.courseId, timeZone: timeZone() },
    })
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
    <StudyLayout email={viewer.email} onSignOut={signOut}>
      <StudyPage
        course={course}
        today={today}
        loadCards={() => studyCards({ data: where })}
        save={(review) => studySave({ data: { ...where, ...review } })}
        onFinished={() => void router.invalidate()}
      />
    </StudyLayout>
  )
}
