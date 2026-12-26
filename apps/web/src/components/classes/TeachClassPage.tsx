import { Link } from '@tanstack/react-router'
import { useState } from 'react'
import { smallButton } from '#/components/buttons'
import { formatJoinCode } from '#/lib/classes/codes'
import type { StudentProgress } from '#/lib/classes/progress'
import type { ClassDetail } from '#/lib/classes/queries'
import { ClassHeader } from './ClassHeader'
import { ClassStudents } from './ClassStudents'

export function TeachClassPage({
  backTo = '/teach',
  teacher,
  info,
  students,
  today,
  joinPath,
  onRename,
  onArchived,
  onJoining,
  onNewCode,
  onReset,
  onRemove,
  onCopy = (path) =>
    navigator.clipboard.writeText(new URL(path, window.location.origin).href),
}: {
  /** The list this page was opened from. */
  backTo?: '/teach' | '/admin/classes'
  /** Who teaches it, for admins. */
  teacher?: React.ReactNode
  info: ClassDetail
  students: StudentProgress[]
  /** The teacher's day (YYYY-MM-DD). */
  today: string
  /** The join link's path, e.g. /join/ABCD-EFGH. */
  joinPath: string
  onRename: (name: string) => Promise<void>
  onArchived: (archived: boolean) => Promise<void>
  onJoining: (open: boolean) => Promise<void>
  onNewCode: () => Promise<void>
  onReset: (userId: string) => Promise<string>
  onRemove: (userId: string) => Promise<void>
  /** Copies the full join link for `path`. */
  onCopy?: (path: string) => Promise<void>
}) {
  const [copied, setCopied] = useState(false)
  const archived = info.archivedAt !== null

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div>
        <Link
          to={backTo}
          className="text-[0.9rem] text-ink-soft hover:text-ink"
        >
          ← Classes
        </Link>
        <ClassHeader info={info} onRename={onRename} onArchived={onArchived} />
        {teacher && <div className="mt-2">{teacher}</div>}
      </div>

      {students.length === 0 ? (
        <p>
          {archived
            ? 'No one joined this class.'
            : 'No one has joined yet. Share the code or the link.'}
        </p>
      ) : (
        <ClassStudents
          students={students}
          today={today}
          onReset={onReset}
          onRemove={onRemove}
        />
      )}

      {!archived && (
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
      )}
    </div>
  )
}
