import { createFileRoute, useRouter } from '@tanstack/react-router'
import { PeoplePage } from '#/components/admin/PeoplePage'
import {
  adminAddTeacher,
  adminPeople,
  adminResetPassword,
  adminSetTeacher,
} from '#/lib/admin/functions'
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
  const router = useRouter()
  return (
    <PeoplePage
      {...Route.useLoaderData()}
      search={Route.useSearch()}
      onSearch={(q) =>
        void navigate({
          search: (prev) => ({ role: prev.role, q: q || undefined }),
        })
      }
      onAddTeacher={async (input) => {
        const { password } = await adminAddTeacher({ data: input })
        void router.invalidate()
        return password
      }}
      onReset={async (userId) =>
        (await adminResetPassword({ data: { userId } })).password
      }
      onSetTeacher={async (userId, teacher) => {
        await adminSetTeacher({ data: { userId, teacher } })
        await router.invalidate()
      }}
    />
  )
}
