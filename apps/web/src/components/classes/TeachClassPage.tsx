import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { field, smallButton } from '#/components/buttons'
import { formatDay } from '#/components/admin/format'
import { formatJoinCode } from '#/lib/classes/codes'
import type { ClassDetail, Student } from '#/lib/classes/queries'
import { MAX_NEW_PER_DAY, MIN_NEW_PER_DAY } from '#/lib/classes/rules'

type RowState =
  | { kind: 'idle' }
  | { kind: 'confirm-reset' | 'confirm-remove' }
  | { kind: 'password'; password: string }
  | { kind: 'error'; message: string }

function StudentRow({
  student,
  onReset,
  onRemove,
}: {
  student: Student
  onReset: () => Promise<string>
  onRemove: () => Promise<void>
}) {
  const [state, setState] = useState<RowState>({ kind: 'idle' })
  const [busy, setBusy] = useState(false)
  const first = student.name.split(/\s+/).at(-1) ?? student.name

  const run = (action: () => Promise<void>) => {
    setBusy(true)
    action()
      .catch((e: unknown) =>
        setState({
          kind: 'error',
          message: e instanceof Error ? e.message : 'Something went wrong.',
        }),
      )
      .finally(() => setBusy(false))
  }

  return (
    <tr className="border-b border-rule last:border-0 align-top">
      <td className="py-2 pr-4">{student.name}</td>
      <td className="py-2 pr-4 font-mono text-[0.9rem]">
        {student.username ?? '—'}
      </td>
      <td className="py-2 pr-4 text-ink-soft">{formatDay(student.joinedAt)}</td>
      <td className="py-2">
        {state.kind === 'idle' && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className={smallButton}
              onClick={() => setState({ kind: 'confirm-reset' })}
            >
              Reset password
            </button>
            <button
              type="button"
              className={smallButton}
              onClick={() => setState({ kind: 'confirm-remove' })}
            >
              Remove
            </button>
          </div>
        )}
        {(state.kind === 'confirm-reset' ||
          state.kind === 'confirm-remove') && (
          <div className="flex flex-wrap items-center gap-2">
            <span>
              {state.kind === 'confirm-reset'
                ? `Reset ${first}'s password?`
                : `Remove ${first} from this class?`}
            </span>
            <button
              type="button"
              disabled={busy}
              className={smallButton}
              onClick={() =>
                run(async () => {
                  if (state.kind === 'confirm-reset') {
                    setState({ kind: 'password', password: await onReset() })
                  } else {
                    await onRemove()
                  }
                })
              }
            >
              {state.kind === 'confirm-reset' ? 'Reset' : 'Remove'}
            </button>
            <button
              type="button"
              className={smallButton}
              onClick={() => setState({ kind: 'idle' })}
            >
              Cancel
            </button>
          </div>
        )}
        {state.kind === 'password' && (
          <div role="status">
            New password:{' '}
            <span className="font-mono font-semibold">{state.password}</span>
            <p className="text-[0.85rem] text-ink-soft">
              Give this to {first}. You can't see it again here.
            </p>
          </div>
        )}
        {state.kind === 'error' && (
          <p role="alert" className="text-flag">
            {state.message}
          </p>
        )}
      </td>
    </tr>
  )
}

export function TeachClassPage({
  info,
  students,
  joinPath,
  onJoining,
  onNewCode,
  onNewPerDay,
  onReset,
  onRemove,
  onCopy = (path) =>
    navigator.clipboard.writeText(new URL(path, window.location.origin).href),
}: {
  info: ClassDetail
  students: Student[]
  /** The join link's path, e.g. /join/ABCD-EFGH. */
  joinPath: string
  onJoining: (open: boolean) => Promise<void>
  onNewCode: () => Promise<void>
  onNewPerDay: (count: number) => Promise<void>
  onReset: (userId: string) => Promise<string>
  onRemove: (userId: string) => Promise<void>
  /** Copies the full join link for `path`. */
  onCopy?: (path: string) => Promise<void>
}) {
  const [perDay, setPerDay] = useState(info.newPerDay)
  const [copied, setCopied] = useState(false)
  const [saved, setSaved] = useState(false)

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link
          to="/teach"
          className="text-[0.9rem] text-ink-soft hover:text-ink"
        >
          ← Classes
        </Link>
        <h1 className="mt-2 font-book text-2xl font-semibold">{info.name}</h1>
        <p className="text-ink-soft">{info.courseTitle}</p>
      </div>

      <section className="flex flex-wrap items-center gap-3 rounded-lg border border-rule bg-sheet p-4">
        <span className="text-ink-soft">Join code</span>
        <span className="font-mono text-xl tracking-widest">
          {formatJoinCode(info.joinCode)}
        </span>
        <button
          type="button"
          className={smallButton}
          onClick={() => void onCopy(joinPath).then(() => setCopied(true))}
        >
          {copied ? 'Copied' : 'Copy link'}
        </button>
        <label className="flex items-center gap-2 text-[0.95rem]">
          <input
            type="checkbox"
            className="accent-tim"
            checked={info.joining}
            onChange={(event) => void onJoining(event.target.checked)}
          />
          Joining open
        </label>
        <button
          type="button"
          className={smallButton}
          onClick={() => void onNewCode().then(() => setCopied(false))}
        >
          New code
        </button>
      </section>

      <form
        className="flex flex-wrap items-center gap-3"
        onSubmit={(event) => {
          event.preventDefault()
          void onNewPerDay(perDay).then(() => setSaved(true))
        }}
      >
        <label className="flex items-center gap-2">
          New cards per day
          <input
            type="number"
            required
            min={MIN_NEW_PER_DAY}
            max={MAX_NEW_PER_DAY}
            value={perDay}
            onChange={(event) => {
              setPerDay(Number(event.target.value))
              setSaved(false)
            }}
            className={`${field} w-20`}
          />
        </label>
        <button type="submit" className={smallButton}>
          {saved ? 'Saved' : 'Save'}
        </button>
      </form>

      <section className="flex flex-col gap-2">
        <h2 className="font-semibold">Students ({students.length})</h2>
        {students.length === 0 ? (
          <p className="text-ink-soft">
            No one has joined yet. Share the code or the link.
          </p>
        ) : (
          <table className="w-full border-collapse text-left">
            <thead className="border-b border-rule text-[0.85rem] text-ink-soft">
              <tr>
                <th className="py-2 pr-4 font-normal">Name</th>
                <th className="py-2 pr-4 font-normal">Username</th>
                <th className="py-2 pr-4 font-normal">Joined</th>
                <th className="py-2 font-normal">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {students.map((student) => (
                <StudentRow
                  key={student.userId}
                  student={student}
                  onReset={() => onReset(student.userId)}
                  onRemove={() => onRemove(student.userId)}
                />
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  )
}
