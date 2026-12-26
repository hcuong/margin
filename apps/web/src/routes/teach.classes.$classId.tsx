import { createFileRoute, notFound, useRouter } from '@tanstack/react-router'
import { TeachClassPage } from '#/components/classes/TeachClassPage'
import { formatJoinCode } from '#/lib/classes/codes'
import {
  removeFromClass,
  renameTeacherClass,
  renewJoinCode,
  resetStudentPassword,
  setClassArchived,
  teacherClass,
  updateClass,
} from '#/lib/classes/functions'

export const Route = createFileRoute('/teach/classes/$classId')({
  // Rendered in the browser only: days depend on the teacher's time zone.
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
  component: TeachClassRoute,
})

function TeachClassRoute() {
  const { class: info, students, today } = Route.useLoaderData()
  const router = useRouter()
  const classId = info.id
  const refresh = () => router.invalidate()
  return (
    <TeachClassPage
      key={info.joinCode}
      info={info}
      students={students}
      today={today}
      joinPath={`/join/${formatJoinCode(info.joinCode)}`}
      onRename={async (name) => {
        await renameTeacherClass({ data: { classId, name } })
        await refresh()
      }}
      onArchived={async (archived) => {
        await setClassArchived({ data: { classId, archived } })
        await refresh()
      }}
      onJoining={async (joining) => {
        await updateClass({ data: { classId, joining } })
        await refresh()
      }}
      onNewCode={async () => {
        await renewJoinCode({ data: { classId } })
        await refresh()
      }}
      onReset={async (userId) => {
        const { password } = await resetStudentPassword({ data: { userId } })
        return password
      }}
      onRemove={async (userId) => {
        await removeFromClass({ data: { classId, userId } })
        await refresh()
      }}
    />
  )
}
