import { createFileRoute } from '@tanstack/react-router'
import { ClassesPage } from '#/components/admin/ClassesPage'
import { adminClasses } from '#/lib/admin/functions'

export const Route = createFileRoute('/admin/classes/')({
  loader: () => adminClasses(),
  head: () => ({ meta: [{ title: 'Classes · Margin' }] }),
  component: ClassesRoute,
})

function ClassesRoute() {
  return <ClassesPage classes={Route.useLoaderData()} />
}
