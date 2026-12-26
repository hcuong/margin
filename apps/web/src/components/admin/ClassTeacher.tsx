// Who teaches a class, and giving it to someone else.
import { useState } from 'react'
import { field, smallButton } from '#/components/buttons'
import type { NextTeachers } from '#/lib/admin/class-teacher'

export function ClassTeacher({
  name,
  next,
  onChange,
}: {
  name: string
  next: NextTeachers
  onChange: (teacherId: string) => Promise<void>
}) {
  const [changing, setChanging] = useState(false)
  const [teacherId, setTeacherId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const close = () => {
    setChanging(false)
    setTeacherId('')
    setError(null)
  }

  if (!changing) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        <span>Teacher: {name}</span>
        <button
          type="button"
          className={smallButton}
          onClick={() => setChanging(true)}
        >
          Change
        </button>
      </div>
    )
  }
  return (
    <form
      aria-label="Change teacher"
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        setBusy(true)
        setError(null)
        onChange(teacherId)
          .then(close)
          .catch((e: unknown) =>
            setError(e instanceof Error ? e.message : 'Something went wrong.'),
          )
          .finally(() => setBusy(false))
      }}
    >
      {next.testOnly && (
        <p className="text-ink-soft">
          This course is test only, so the new teacher must also be an admin.
        </p>
      )}
      {next.teachers.length === 0 && <p>No other teacher can take it.</p>}
      <div className="flex flex-wrap items-center gap-2">
        {next.teachers.length > 0 && (
          <>
            <select
              aria-label="New teacher"
              required
              value={teacherId}
              onChange={(event) => setTeacherId(event.target.value)}
              className={`${field} max-w-full min-w-0`}
            >
              <option value="">Choose a teacher</option>
              {next.teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.login})
                </option>
              ))}
            </select>
            <button
              type="submit"
              disabled={busy || !teacherId}
              className={smallButton}
            >
              Save
            </button>
          </>
        )}
        <button
          type="button"
          disabled={busy}
          className={smallButton}
          onClick={close}
        >
          Cancel
        </button>
      </div>
      {error && (
        <p role="alert" className="text-flag">
          {error}
        </p>
      )}
    </form>
  )
}
