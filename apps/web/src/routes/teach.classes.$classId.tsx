import { createFileRoute, notFound, useRouter } from '@tanstack/react-router'
import { TeachClassPage } from '#/components/classes/TeachClassPage'
import { formatJoinCode } from '#/lib/classes/codes'
import {
  removeFromClass,
  renewJoinCode,
  resetStudentPassword,
  teacherClass,
  updateClass,
} from '#/lib/classes/functions'

export const Route = createFileRoute('/teach/classes/$classId')({
  loader: async ({ params }) => {
    const data = await teacherClass({ data: { classId: params.classId } })
    if (!data) throw notFound()
    return data
  },
  head: ({ loaderData }) => ({
    meta: [{ title: `${loaderData?.class.name ?? 'Class'} · Margin` }],
  }),
  component: TeachClassRoute,
})

function TeachClassRoute() {
  const { class: info, students } = Route.useLoaderData()
  const router = useRouter()
  const classId = info.id
  const refresh = () => router.invalidate()
  return (
    <TeachClassPage
      key={info.joinCode}
      info={info}
      students={students}
      joinPath={`/join/${formatJoinCode(info.joinCode)}`}
      onJoining={async (joining) => {
        await updateClass({ data: { classId, joining } })
        await refresh()
      }}
      onNewCode={async () => {
        await renewJoinCode({ data: { classId } })
        await refresh()
      }}
      onNewPerDay={async (newPerDay) => {
        await updateClass({ data: { classId, newPerDay } })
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
