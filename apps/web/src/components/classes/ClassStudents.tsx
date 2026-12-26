// The class's students and who is studying: those who have stopped come first.
// A name opens the student's account actions.
import { useId, useState } from 'react'
import { AccountActions } from '#/components/AccountActions'
import { formatDay } from '#/components/admin/format'
import type { StudentProgress } from '#/lib/classes/progress'
import { addDays } from '#/lib/learning/days'

/** Username, join date, and the rarely used account actions. */
function StudentAccount({
  student,
  onReset,
  onRemove,
}: {
  student: StudentProgress
  onReset: () => Promise<string>
  onRemove: () => Promise<void>
}) {
  return (
    <div className="flex flex-col gap-2 pb-1 pl-5">
      <p className="text-[0.9rem] text-ink-soft">
        Username{' '}
        <span className="font-mono text-ink">{student.username ?? '—'}</span> ·
        joined {formatDay(student.joinedAt)}
      </p>
      <AccountActions
        name={student.name}
        actions={[
          {
            label: 'Reset password',
            question: `Reset ${student.name}'s password?`,
            confirm: 'Reset',
            run: onReset,
          },
          {
            label: 'Remove',
            question: `Remove ${student.name} from this class?`,
            confirm: 'Remove',
            run: async () => {
              await onRemove()
              return undefined
            },
          },
        ]}
      />
    </div>
  )
}

const studiedDays = (student: StudentProgress) =>
  student.days.filter((day) => day.studied).length

/** 12 Dec, with the year only when it isn't this one. */
function shortDay(ms: number, today: string): string {
  const text = formatDay(ms)
  const thisYear = ` ${today.slice(0, 4)}`
  return text.endsWith(thisYear) ? text.slice(0, -thisYear.length) : text
}

function lastStudied(student: StudentProgress, today: string) {
  if (!student.lastDay) {
    // On a phone the join date goes on its own line, to leave room for names.
    return (
      <>
        Not yet<span className="hidden md:inline"> · </span>
        <span className="block md:inline">
          joined {shortDay(student.joinedAt, today)}
        </span>
      </>
    )
  }
  if (student.lastDay === today) return 'Today'
  if (student.lastDay === addDays(today, -1)) return 'Yesterday'
  return shortDay(Date.parse(student.lastDay), today)
}

function summary(students: StudentProgress[], today: string): string {
  const now = students.filter((s) => s.lastDay === today).length
  const stopped = students.filter((s) => studiedDays(s) === 0).length
  const first = `${now} of ${students.length} studied today`
  if (stopped === 0) return first
  return `${first} · ${stopped} ${stopped === 1 ? "hasn't" : "haven't"} studied in the last 7 days`
}

// Two lines on a phone: name and last studied, then days and cards.
const columns =
  'grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-2 md:grid-cols-[1fr_auto_4rem_11.5rem]'

function StudentRow({
  student,
  today,
  onReset,
  onRemove,
}: {
  student: StudentProgress
  today: string
  onReset: () => Promise<string>
  onRemove: () => Promise<void>
}) {
  const [open, setOpen] = useState(false)
  const accountId = useId()
  return (
    <li className="border-b border-rule last:border-0">
      <div className={`${columns} py-3`}>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={accountId}
          onClick={() => setOpen(!open)}
          className="flex items-baseline gap-2 text-left hover:text-tim"
        >
          <span
            aria-hidden
            className="w-3 shrink-0 text-xl leading-none text-ink-soft"
          >
            {open ? '▾' : '▸'}
          </span>
          {student.name}
        </button>
        <span className="text-right text-[0.9rem] text-ink-soft md:order-last md:text-left">
          <span className="sr-only">Last studied: </span>
          {lastStudied(student, today)}
        </span>
        <div className="flex gap-1 pl-5 md:pl-0">
          <span className="sr-only">
            Studied {studiedDays(student)} of the last 7 days
          </span>
          {student.days.map((day) => (
            <span
              key={day.day}
              aria-hidden
              className={`size-5 rounded-sm ${day.studied ? 'bg-ink' : 'bg-rule'}`}
            />
          ))}
        </div>
        <span className="text-right">
          {student.cards}
          <span className="md:sr-only">
            {student.cards === 1 ? ' card' : ' cards'}
          </span>
        </span>
      </div>
      {/* Hidden, not removed: closing the row keeps a new password. */}
      <div id={accountId} hidden={!open} className="pb-3">
        <StudentAccount
          student={student}
          onReset={onReset}
          onRemove={onRemove}
        />
      </div>
    </li>
  )
}

export function ClassStudents({
  students,
  today,
  onReset,
  onRemove,
}: {
  /** Not empty; in the order to show. */
  students: StudentProgress[]
  /** The teacher's day (YYYY-MM-DD). */
  today: string
  onReset: (userId: string) => Promise<string>
  onRemove: (userId: string) => Promise<void>
}) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="font-semibold">{summary(students, today)}</h2>
      <div>
        {/* Every row says what its numbers are, so this is only for the eye. */}
        <div
          aria-hidden
          className={`${columns} border-b border-rule pb-2 text-[0.85rem] text-ink-soft`}
        >
          <span className="hidden md:block">Student</span>
          <div className="flex gap-1 pl-5 md:pl-0">
            {students[0].days.map(({ day, isToday }) => (
              <span
                key={day}
                className={`w-5 text-center ${isToday ? 'font-semibold text-ink' : ''}`}
              >
                {'SMTWTFS'[new Date(day).getUTCDay()]}
              </span>
            ))}
          </div>
          <span className="hidden text-right md:block">Cards</span>
          <span className="hidden md:block">Last studied</span>
        </div>
        <ul>
          {students.map((student) => (
            <StudentRow
              key={student.userId}
              student={student}
              today={today}
              onReset={() => onReset(student.userId)}
              onRemove={() => onRemove(student.userId)}
            />
          ))}
        </ul>
      </div>
    </section>
  )
}
