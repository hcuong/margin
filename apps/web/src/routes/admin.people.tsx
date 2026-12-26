import { createFileRoute } from '@tanstack/react-router'
import { PeoplePage } from '#/components/admin/PeoplePage'
import { adminPeople } from '#/lib/admin/functions'
import { peopleSearch } from '#/lib/admin/search'

export const Route = createFileRoute('/admin/people')({
  validateSearch: peopleSearch,
  loaderDeps: ({ search }) => search,
  loader: ({ deps }) => adminPeople({ data: deps }),
  head: () => ({ meta: [{ title: 'People · Margin' }] }),
  component: PeopleRoute,
})

function PeopleRoute() {
  const navigate = Route.useNavigate()
  return (
    <PeoplePage
      {...Route.useLoaderData()}
      search={Route.useSearch()}
      onSearch={(q) =>
        void navigate({
          search: (prev) => ({ role: prev.role, q: q || undefined }),
        })
      }
    />
  )
}
