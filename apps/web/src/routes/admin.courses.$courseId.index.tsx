import { createFileRoute, notFound } from '@tanstack/react-router'
import { CardsPage } from '#/components/admin/CardsPage'
import { adminCards } from '#/lib/admin/functions'
import { cardsSearch } from '#/lib/admin/search'

export const Route = createFileRoute('/admin/courses/$courseId/')({
  validateSearch: cardsSearch,
  loaderDeps: ({ search }) => search,
  loader: async ({ params, deps }) => {
    const data = await adminCards({
      data: { courseId: params.courseId, ...deps },
    })
    if (!data) throw notFound()
    return data
  },
  head: ({ loaderData }) => ({
    meta: [{ title: `${loaderData?.course.title ?? 'Course'} · Margin` }],
  }),
  component: CardsRoute,
})

function CardsRoute() {
  const data = Route.useLoaderData()
  const search = Route.useSearch()
  const navigate = Route.useNavigate()
  return (
    <CardsPage
      key={search.q ?? ''}
      {...data}
      search={search}
      onSearch={(q) =>
        void navigate({
          search: (prev) => ({ ...prev, q: q || undefined, page: undefined }),
        })
      }
      onShowHidden={(show) =>
        void navigate({
          search: (prev) => ({
            ...prev,
            hidden: show ? true : undefined,
            page: undefined,
          }),
        })
      }
    />
  )
}
