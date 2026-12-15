import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { field, primaryButton } from '#/components/buttons'
import { formatJoinCode } from '#/lib/classes/codes'
import type { TeacherClass } from '#/lib/classes/queries'
import { MAX_NEW_PER_DAY, MIN_NEW_PER_DAY } from '#/lib/classes/rules'

export type NewClass = { name: string; courseId: string; newPerDay: number }

type Course = { id: string; title: string; testOnly: boolean }

function CreateClass({
  courses,
  onCreate,
}: {
  courses: Course[]
  onCreate: (input: NewClass) => Promise<void>
}) {
  const [name, setName] = useState('')
  const [courseId, setCourseId] = useState(courses.at(0)?.id ?? '')
  const [perDay, setPerDay] = useState(10)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (courses.length === 0) {
    return <p className="text-ink-soft">No courses are available yet.</p>
  }
  return (
    <form
      aria-label="Create class"
      className="flex flex-col gap-3 rounded-lg border border-rule bg-sheet p-5"
      onSubmit={(event) => {
        event.preventDefault()
        setBusy(true)
        setError(null)
        onCreate({ name: name.trim(), courseId, newPerDay: perDay }).catch(
          (e: unknown) => {
            setError(e instanceof Error ? e.message : 'Something went wrong.')
            setBusy(false)
          },
        )
      }}
    >
      <h2 className="font-semibold">Create a class</h2>
      <label className="flex flex-col gap-1 text-[0.95rem]">
        Name
        <input
          required
          maxLength={80}
          placeholder="10A1 English"
          value={name}
          onChange={(event) => setName(event.target.value)}
          className={field}
        />
      </label>
      <label className="flex flex-col gap-1 text-[0.95rem]">
        Course
        <select
          value={courseId}
          onChange={(event) => setCourseId(event.target.value)}
          className={field}
        >
          {courses.map((course) => (
            <option key={course.id} value={course.id}>
              {course.title}
              {course.testOnly ? ' (test only)' : ''}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1 text-[0.95rem]">
        New cards per day
        <input
          type="number"
          required
          min={MIN_NEW_PER_DAY}
          max={MAX_NEW_PER_DAY}
          value={perDay}
          onChange={(event) => setPerDay(Number(event.target.value))}
          className={`${field} w-24`}
        />
      </label>
      {error && (
        <p role="alert" className="text-flag">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={busy}
        className={`${primaryButton} self-start`}
      >
        Create class
      </button>
    </form>
  )
}

export function TeachPage({
  classes,
  courses,
  onCreate,
}: {
  classes: TeacherClass[]
  courses: Course[]
  onCreate: (input: NewClass) => Promise<void>
}) {
  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <h1 className="font-book text-2xl font-semibold">Classes</h1>
        {classes.length === 0 ? (
          <p className="text-ink-soft">No classes yet. Create one below.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {classes.map((c) => (
              <li
                key={c.id}
                className="flex flex-wrap items-baseline gap-x-4 rounded-lg border border-rule bg-sheet p-4"
              >
                <Link
                  to="/teach/classes/$classId"
                  params={{ classId: c.id }}
                  className="font-semibold hover:text-tim"
                >
                  {c.name}
                </Link>
                <span className="text-ink-soft">{c.courseTitle}</span>
                <span className="text-ink-soft">
                  {c.studentCount}{' '}
                  {c.studentCount === 1 ? 'student' : 'students'}
                </span>
                <span className="ml-auto font-mono tracking-widest">
                  {formatJoinCode(c.joinCode)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <CreateClass courses={courses} onCreate={onCreate} />
    </div>
  )
}
