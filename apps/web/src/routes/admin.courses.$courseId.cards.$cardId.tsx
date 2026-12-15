import { createFileRoute, notFound } from '@tanstack/react-router'
import { CardPage } from '#/components/admin/CardPage'
import { adminCard } from '#/lib/admin/functions'
import { cardSearch } from '#/lib/admin/search'

export const Route = createFileRoute('/admin/courses/$courseId/cards/$cardId')({
  validateSearch: cardSearch,
  loaderDeps: ({ search }) => search,
  loader: async ({ params, deps }) => {
    const data = await adminCard({ data: { ...params, ...deps } })
    if (!data) throw notFound()
    return data
  },
  head: ({ loaderData }) => ({
    meta: [{ title: `${loaderData?.card.word ?? 'Card'} · Margin` }],
  }),
  component: CardRoute,
})

function CardRoute() {
  return <CardPage {...Route.useLoaderData()} search={Route.useSearch()} />
}
