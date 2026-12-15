import { Link } from '@tanstack/react-router'
import type { CourseSummary } from '#/lib/courses/browse'
import type { CardSearch } from '#/lib/admin/search'
import { ClozeBack, ClozeFront, OpenCard } from '#/components/cards/CardViews'
import type { CardFields } from '#/components/cards/CardViews'
import { Badge } from './CoursesPage'

const stepLink = 'rounded-full border border-rule px-3 py-1 hover:text-tim'

export function CardPage({
  course,
  card,
  prevId,
  nextId,
  search,
}: {
  course: CourseSummary
  card: CardFields & { id: string; position: number; hidden: boolean }
  prevId: string | null
  nextId: string | null
  search: CardSearch
}) {
  const step = (cardId: string) => ({
    to: '/admin/courses/$courseId/cards/$cardId' as const,
    params: { courseId: course.id, cardId },
    search,
  })

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Link
          to="/admin/courses/$courseId"
          params={{ courseId: course.id }}
          search={search}
          className="text-[0.9rem] text-ink-soft hover:text-ink"
        >
          ← {course.title}
        </Link>
        <nav aria-label="Cards" className="ml-auto flex gap-2 text-[0.95rem]">
          {prevId && (
            <Link {...step(prevId)} className={stepLink}>
              ‹ Previous
            </Link>
          )}
          {nextId && (
            <Link {...step(nextId)} className={stepLink}>
              Next ›
            </Link>
          )}
        </nav>
      </div>

      <p className="mb-4 flex flex-wrap items-center gap-2 text-[0.9rem] text-ink-soft">
        <span>#{card.position + 1}</span>
        <span>·</span>
        <span>id {card.id}</span>
        {card.hidden && <Badge>hidden</Badge>}
      </p>

      <div className="grid items-start gap-5 lg:grid-cols-3">
        <OpenCard card={card} translationLang={course.translation} />
        <ClozeFront card={card} translationLang={course.translation} />
        <ClozeBack card={card} translationLang={course.translation} />
      </div>
    </>
  )
}
