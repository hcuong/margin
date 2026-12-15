import { createFileRoute } from '@tanstack/react-router'
import { CoursesPage } from '#/components/admin/CoursesPage'
import { adminCourses } from '#/lib/admin/functions'

export const Route = createFileRoute('/admin/')({
  loader: () => adminCourses(),
  component: CoursesRoute,
})

function CoursesRoute() {
  return <CoursesPage courses={Route.useLoaderData()} />
}
