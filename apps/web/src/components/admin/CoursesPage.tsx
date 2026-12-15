import { Link } from '@tanstack/react-router'
import type { CourseSummary } from '#/lib/courses/browse'
import { formatCount, formatDay, languages } from './format'

export function Badge({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-full bg-tim-soft px-2 py-0.5 text-[0.8rem] text-tim">
      {children}
    </span>
  )
}

export function CoursesPage({ courses }: { courses: CourseSummary[] }) {
  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold">Courses</h1>
      {courses.length === 0 ? (
        <p className="text-ink-soft">
          No courses yet. Import one with <code>pnpm course:import</code>.
        </p>
      ) : (
        <ul className="divide-y divide-rule rounded-lg border border-rule bg-sheet">
          {courses.map((course) => (
            <li key={course.id} className="flex flex-col gap-1 px-5 py-4">
              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <Link
                  to="/admin/courses/$courseId"
                  params={{ courseId: course.id }}
                  className="font-book text-lg font-semibold hover:text-tim"
                >
                  {course.title}
                </Link>
                <span className="text-ink-soft">{languages(course)}</span>
                <span>
                  {formatCount(course.cardCount)} cards
                  {course.hiddenCount > 0 && (
                    <span className="text-ink-soft">
                      {' '}
                      ({formatCount(course.hiddenCount)} hidden)
                    </span>
                  )}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.9rem] text-ink-soft">
                {course.testOnly && <Badge>test only</Badge>}
                <span>license: {course.license}</span>
                <span>imported {formatDay(course.importedAt)}</span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
