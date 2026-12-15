import { createFileRoute, useNavigate } from '@tanstack/react-router'
import { TeachPage } from '#/components/classes/TeachPage'
import { createTeacherClass, teacherHome } from '#/lib/classes/functions'

export const Route = createFileRoute('/teach/')({
  loader: () => teacherHome(),
  component: TeachIndexRoute,
})

function TeachIndexRoute() {
  const { classes, courses } = Route.useLoaderData()
  const navigate = useNavigate()
  return (
    <TeachPage
      classes={classes}
      courses={courses}
      onCreate={async (input) => {
        const { id } = await createTeacherClass({ data: input })
        await navigate({
          to: '/teach/classes/$classId',
          params: { classId: id },
        })
      }}
    />
  )
}
