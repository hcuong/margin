// Search params of the admin pages. Defaults are left out, so URLs stay
// short and links can pass along only what is set.
import type { PeopleRole } from './people'

export type CardsSearch = { q?: string; page?: number; hidden?: true }
export type CardSearch = { hidden?: true }
export type PeopleSearch = { q?: string; role?: PeopleRole; page?: number }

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

export function peopleSearch(raw: Record<string, unknown>): PeopleSearch {
  const search: PeopleSearch = {}
  if (typeof raw.q === 'string' && raw.q.trim()) search.q = raw.q
  if (raw.role === 'teacher' || raw.role === 'student') search.role = raw.role
  const page = readPage(raw.page)
  if (page) search.page = page
  return search
}
