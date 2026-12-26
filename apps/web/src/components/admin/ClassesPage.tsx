// Every teacher's classes.
import { Link } from '@tanstack/react-router'
import { ArchivedClasses } from '#/components/classes/ArchivedClasses'
import type { TeacherClass } from '#/lib/classes/queries'

// On a phone: name and students, then teacher, then course.
function ClassList({ classes }: { classes: TeacherClass[] }) {
  return (
    <ul className="border-t border-rule">
      {classes.map((c) => (
        <li
          key={c.id}
          className="grid grid-cols-[1fr_auto] items-baseline gap-x-4 gap-y-1 border-b border-rule py-3 last:border-0 md:grid-cols-[1fr_1fr_7rem]"
        >
          <Link
            to="/admin/classes/$classId"
            params={{ classId: c.id }}
            className="font-semibold wrap-anywhere hover:text-tim"
          >
            {c.name}
          </Link>
          <span className="text-[0.9rem] text-ink-soft md:order-1 md:text-right">
            {c.studentCount} {c.studentCount === 1 ? 'student' : 'students'}
          </span>
          <span className="col-span-2 wrap-anywhere md:col-span-1">
            {c.teacherName}
          </span>
          <span className="col-span-2 text-[0.9rem] text-ink-soft md:order-2 md:col-span-3">
            {c.courseTitle}
          </span>
        </li>
      ))}
    </ul>
  )
}

export function ClassesPage({ classes }: { classes: TeacherClass[] }) {
  const current = classes.filter((c) => c.archivedAt === null)
  const archived = classes.filter((c) => c.archivedAt !== null)
  return (
    <>
      <h1 className="mb-6 text-2xl font-semibold">Classes</h1>
      {current.length === 0 ? (
        <p className="mb-4 text-ink-soft">
          {archived.length === 0
            ? 'No classes yet. Teachers create them.'
            : 'No classes in use.'}
        </p>
      ) : (
        <ClassList classes={current} />
      )}
      <ArchivedClasses count={archived.length}>
        <ClassList classes={archived} />
      </ArchivedClasses>
    </>
  )
}
