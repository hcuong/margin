import { Link } from '@tanstack/react-router'
import { primaryButton } from '#/components/buttons'
import type { MyClass } from '#/lib/classes/queries'
import { JoinCodeForm } from './JoinCodeForm'

/** The home page for signed-in users: their classes, and their other areas. */
export function HomePage({
  classes,
  isTeacher,
  isAdmin,
  onJoinCode,
}: {
  classes: MyClass[]
  isTeacher: boolean
  isAdmin: boolean
  onJoinCode: (code: string) => void
}) {
  return (
    <div className="flex flex-col gap-8">
      {classes.length > 0 && (
        <section className="flex flex-col gap-3">
          <h1 className="font-book text-2xl font-semibold">My classes</h1>
          <ul className="flex flex-col gap-3">
            {classes.map((c) => (
              <li
                key={c.id}
                className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border border-rule bg-sheet p-4"
              >
                <div className="flex-1">
                  <p className="font-semibold">
                    {c.name}
                    <span className="font-normal text-ink-soft">
                      {' '}
                      · {c.teacherName}
                    </span>
                  </p>
                  <p className="text-ink-soft">{c.courseTitle}</p>
                </div>
                <Link
                  to="/study/$courseId"
                  params={{ courseId: c.courseId }}
                  className={`${primaryButton} inline-flex items-center`}
                >
                  Study
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">
          {classes.length > 0 ? 'Join another class' : 'Join a class'}
        </h2>
        <p className="text-ink-soft">Your teacher gives you the code.</p>
        <JoinCodeForm onCode={onJoinCode} />
      </section>
      {(isTeacher || isAdmin) && (
        <nav className="flex gap-6">
          {isTeacher && (
            <Link to="/teach" className="text-tim hover:underline">
              Teaching →
            </Link>
          )}
          {isAdmin && (
            <Link to="/admin" className="text-tim hover:underline">
              Admin →
            </Link>
          )}
        </nav>
      )}
    </div>
  )
}
