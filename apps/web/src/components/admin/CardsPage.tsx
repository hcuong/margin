import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import type { CardSummary, CourseSummary } from '#/lib/courses/browse'
import type { CardsSearch } from '#/lib/admin/search'
import { Badge } from './CoursesPage'
import { formatCount, languages } from './format'

const pageLink = 'rounded-full border border-rule px-3 py-1 hover:text-tim'

function Dot({ on, label }: { on: boolean; label: string }) {
  return on ? (
    <span aria-label={label} role="img" className="text-tim">
      ●
    </span>
  ) : (
    <span className="text-rule">○</span>
  )
}

export function CardsPage({
  course,
  cards,
  total,
  pageCount,
  search,
  onSearch,
  onShowHidden,
}: {
  course: CourseSummary
  cards: CardSummary[]
  total: number
  pageCount: number
  search: CardsSearch
  onSearch: (q: string) => void
  onShowHidden: (show: boolean) => void
}) {
  const [q, setQ] = useState(search.q ?? '')
  const page = search.page ?? 1
  const params = { courseId: course.id }
  const cardSearch = search.hidden ? { hidden: true as const } : {}

  return (
    <>
      <Link to="/admin" className="text-[0.9rem] text-ink-soft hover:text-ink">
        ← Courses
      </Link>
      <div className="mt-2 mb-6 flex flex-wrap items-baseline gap-x-4">
        <h1 className="font-book text-2xl font-semibold">{course.title}</h1>
        <span className="text-ink-soft">{languages(course)}</span>
        {course.testOnly && <Badge>test only</Badge>}
        <Link
          to="/study/$courseId"
          params={params}
          className="ml-auto self-center rounded-full bg-tim px-4 py-1.5 text-[0.95rem] font-medium text-sheet"
        >
          Study
        </Link>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-4">
        <form
          role="search"
          onSubmit={(event) => {
            event.preventDefault()
            onSearch(q.trim())
          }}
        >
          <input
            type="search"
            value={q}
            onChange={(event) => setQ(event.target.value)}
            aria-label="Search words"
            placeholder="Search words…"
            className="h-9 w-64 rounded-lg border border-rule bg-sheet px-3 outline-none focus:border-tim"
          />
        </form>
        <label className="flex cursor-pointer items-center gap-2 text-[0.95rem]">
          <input
            type="checkbox"
            checked={search.hidden ?? false}
            onChange={(event) => onShowHidden(event.target.checked)}
            className="accent-tim"
          />
          Show hidden
        </label>
        <span className="ml-auto text-[0.9rem] text-ink-soft">
          {formatCount(total)} {total === 1 ? 'card' : 'cards'}
        </span>
      </div>

      {cards.length === 0 ? (
        <p className="text-ink-soft">No cards match.</p>
      ) : (
        <table className="w-full table-fixed border-collapse overflow-hidden rounded-lg bg-sheet text-left">
          <thead className="border-b border-rule text-[0.85rem] text-ink-soft">
            <tr>
              <th className="w-16 px-3 py-2 font-medium">#</th>
              <th className="w-48 px-3 py-2 font-medium">Word</th>
              <th className="px-3 py-2 font-medium">Meaning</th>
              <th className="w-12 px-2 py-2 text-center font-medium">
                <span aria-label="audio" role="img">
                  🔊
                </span>
              </th>
              <th className="w-12 px-2 py-2 text-center font-medium">
                <span aria-label="image" role="img">
                  🖼
                </span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-rule">
            {cards.map((card) => (
              <tr key={card.id} className={card.hidden ? 'text-ink-soft' : ''}>
                <td className="px-3 py-2 tabular-nums">{card.position + 1}</td>
                <td className="truncate px-3 py-2">
                  <Link
                    to="/admin/courses/$courseId/cards/$cardId"
                    params={{ courseId: course.id, cardId: card.id }}
                    search={cardSearch}
                    className="font-book font-semibold hover:text-tim"
                  >
                    {card.word}
                  </Link>
                  {card.hidden && (
                    <span className="ml-2">
                      <Badge>hidden</Badge>
                    </span>
                  )}
                </td>
                <td className="truncate px-3 py-2" title={card.meaning}>
                  {card.meaning}
                </td>
                <td className="px-2 py-2 text-center">
                  <Dot on={card.hasAudio} label="has audio" />
                </td>
                <td className="px-2 py-2 text-center">
                  <Dot on={card.hasImage} label="has image" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {pageCount > 1 && (
        <nav
          aria-label="Pages"
          className="mt-4 flex items-center justify-center gap-3 text-[0.95rem]"
        >
          {page > 1 && (
            <Link
              to="/admin/courses/$courseId"
              params={params}
              search={{ ...search, page: page > 2 ? page - 1 : undefined }}
              className={pageLink}
            >
              ‹ Previous
            </Link>
          )}
          <span className="text-ink-soft">
            Page {page} of {pageCount}
          </span>
          {page < pageCount && (
            <Link
              to="/admin/courses/$courseId"
              params={params}
              search={{ ...search, page: page + 1 }}
              className={pageLink}
            >
              Next ›
            </Link>
          )}
        </nav>
      )}
    </>
  )
}
