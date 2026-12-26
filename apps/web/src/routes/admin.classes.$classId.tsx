import { createFileRoute, notFound } from '@tanstack/react-router'
import { TeachClassPage } from '#/components/classes/TeachClassPage'
import { useClassActions } from '#/components/classes/useClassActions'
import { formatJoinCode } from '#/lib/classes/codes'
import { teacherClass } from '#/lib/classes/functions'

export const Route = createFileRoute('/admin/classes/$classId')({
  // Rendered in the browser only: days depend on the admin's time zone.
  ssr: false,
  loader: async ({ params }) => {
    const data = await teacherClass({
      data: {
        classId: params.classId,
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      },
    })
    if (!data) throw notFound()
    return data
  },
  head: ({ loaderData }) => ({
    meta: [{ title: `${loaderData?.class.name ?? 'Class'} · Margin` }],
  }),
  component: AdminClassRoute,
})

function AdminClassRoute() {
  const { class: info, students, today } = Route.useLoaderData()
  const actions = useClassActions(info.id)
  return (
    <TeachClassPage
      key={info.joinCode}
      backTo="/admin/classes"
      info={info}
      students={students}
      today={today}
      joinPath={`/join/${formatJoinCode(info.joinCode)}`}
      {...actions}
    />
  )
}
