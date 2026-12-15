// Search params of the admin card pages. Defaults are left out, so URLs stay
// short and links can pass along only what is set.

export type CardsSearch = { q?: string; page?: number; hidden?: true }
export type CardSearch = { hidden?: true }

function readPage(value: unknown): number | undefined {
  const page = typeof value === 'string' ? Number(value) : value
  return typeof page === 'number' && Number.isInteger(page) && page > 1
    ? page
    : undefined
}

export function cardsSearch(raw: Record<string, unknown>): CardsSearch {
  const search: CardsSearch = {}
  if (typeof raw.q === 'string' && raw.q.trim()) search.q = raw.q
  const page = readPage(raw.page)
  if (page) search.page = page
  if (raw.hidden === true) search.hidden = true
  return search
}

export function cardSearch(raw: Record<string, unknown>): CardSearch {
  return raw.hidden === true ? { hidden: true } : {}
}
