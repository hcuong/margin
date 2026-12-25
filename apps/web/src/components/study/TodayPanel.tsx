import { useRef, useState } from 'react'
import type { StudyCourse, Today } from '#/lib/study/queries'
import { MAX_REVIEWS } from '#/lib/learning/session'
import { NEW_PER_DAY_CHOICES } from '#/lib/learning/new-words'
import { field, primaryButton } from '#/components/buttons'
import { StudyStats } from './StudyStats'

/** The course and Start; beside it (below on a phone) stats and the setting. */
export function TodayPanel({
  course,
  today,
  starting,
  onStart,
  onNewPerDay,
}: {
  course: StudyCourse
  today: Today
  starting: boolean
  onStart: () => void
  /** Saves the choice and reloads today's counts. */
  onNewPerDay: (count: number) => Promise<void>
}) {
  const perDay = useNewPerDay(today.newPerDay, onNewPerDay)
  const nothing = today.due === 0 && today.fresh === 0
  return (
    <div className="grid gap-5 sm:grid-cols-[5fr_6fr]">
      <section className="flex flex-col items-center justify-center gap-4 rounded-lg border border-rule bg-sheet p-5 text-center">
        <h1 className="font-book text-2xl font-semibold text-balance">
          {course.title}
        </h1>
        <div className="flex flex-col gap-2 self-stretch">
          <p className="text-ink-soft">
            {today.started} of {today.words} words started
          </p>
          <div aria-hidden className="h-1.5 rounded-full bg-rule">
            <div
              className="h-full rounded-full bg-ink"
              style={{
                width: `${(100 * today.started) / Math.max(1, today.words)}%`,
              }}
            />
          </div>
        </div>
        {nothing ? (
          <p className="text-balance">
            All done for today. Come back tomorrow.
          </p>
        ) : (
          <>
            <div className="flex items-center gap-3">
              <button
                type="button"
                // Not after a choice: the student is still at the picker.
                autoFocus={!perDay.changed}
                disabled={starting || perDay.saving}
                onClick={onStart}
                className={primaryButton}
              >
                Start
              </button>
              <span className="text-ink-soft">about {today.minutes} min</span>
            </div>
            {today.due > MAX_REVIEWS && (
              <p className="text-[0.9rem] text-ink-soft">
                Sessions take {MAX_REVIEWS} reviews at a time.
              </p>
            )}
          </>
        )}
      </section>
      <StudyStats today={today} />
      <div className="flex flex-col items-center gap-3 sm:col-span-2">
        <label className="flex items-center gap-3 text-ink-soft">
          New words a day
          <select
            value={perDay.value}
            disabled={starting}
            onChange={(event) => void perDay.choose(Number(event.target.value))}
            className={`${field} text-ink`}
          >
            {NEW_PER_DAY_CHOICES.map((count) => (
              <option key={count} value={count}>
                {count}
              </option>
            ))}
          </select>
        </label>
        {perDay.failed && (
          <p role="alert" className="text-flag">
            Couldn't save. Try again.
          </p>
        )}
      </div>
    </div>
  )
}

/**
 * Shows a choice at once while it saves, and the stored number again if that
 * fails. Saves run one at a time, so the last choice always wins.
 */
function useNewPerDay(stored: number, save: (count: number) => Promise<void>) {
  const [choice, setChoice] = useState<number | null>(null)
  const [failed, setFailed] = useState(false)
  const [changed, setChanged] = useState(false)
  const latest = useRef(0)
  const queue = useRef<Promise<void>>(Promise.resolve())

  async function choose(count: number) {
    const id = ++latest.current
    const isLatest = () => id === latest.current
    setChoice(count)
    setChanged(true)
    setFailed(false)
    const saving = queue.current.then(() =>
      isLatest() ? save(count) : undefined,
    )
    queue.current = saving.catch(() => undefined)
    try {
      await saving
    } catch {
      if (isLatest()) setFailed(true)
    }
    if (isLatest()) setChoice(null)
  }

  return {
    value: choice ?? stored,
    saving: choice !== null,
    failed,
    changed,
    choose,
  }
}
