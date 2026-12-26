import { createFileRoute, notFound, useRouter } from '@tanstack/react-router'
import { ClassTeacher } from '#/components/admin/ClassTeacher'
import { TeachClassPage } from '#/components/classes/TeachClassPage'
import { useClassActions } from '#/components/classes/useClassActions'
import { adminGiveClass, adminNextTeachers } from '#/lib/admin/functions'
import { formatJoinCode } from '#/lib/classes/codes'
import { teacherClass } from '#/lib/classes/functions'

export const Route = createFileRoute('/admin/classes/$classId')({
  // Rendered in the browser only: days depend on the admin's time zone.
  ssr: false,
  loader: async ({ params }) => {
    const { classId } = params
    const { timeZone } = Intl.DateTimeFormat().resolvedOptions()
    const [data, next] = await Promise.all([
      teacherClass({ data: { classId, timeZone } }),
      adminNextTeachers({ data: { classId } }),
    ])
    if (!data || !next) throw notFound()
    return { ...data, next }
  },
  head: ({ loaderData }) => ({
    meta: [{ title: `${loaderData?.class.name ?? 'Class'} · Margin` }],
  }),
  component: AdminClassRoute,
})

function AdminClassRoute() {
  const { class: info, students, today, next } = Route.useLoaderData()
  const router = useRouter()
  const actions = useClassActions(info.id)
  return (
    <TeachClassPage
      key={info.joinCode}
      backTo="/admin/classes"
      teacher={
        <ClassTeacher
          name={info.teacherName}
          next={next}
          onChange={async (teacherId) => {
            await adminGiveClass({ data: { classId: info.id, teacherId } })
            await router.invalidate()
          }}
        />
      }
      info={info}
      students={students}
      today={today}
      joinPath={`/join/${formatJoinCode(info.joinCode)}`}
      {...actions}
    />
  )
}
