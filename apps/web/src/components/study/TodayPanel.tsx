import { useRef, useState } from 'react'
import type { StudyCourse, Today } from '#/lib/study/queries'
import { MAX_REVIEWS } from '#/lib/learning/session'
import { NEW_PER_DAY_CHOICES } from '#/lib/learning/new-words'
import { field, primaryButton } from '#/components/buttons'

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
    <section className="flex flex-col items-start gap-3">
      <h1 className="font-book text-2xl font-semibold">{course.title}</h1>
      {today.streak > 0 && (
        <p>
          <span aria-hidden>🔥 </span>
          {today.streak}-day streak
        </p>
      )}
      {nothing ? (
        <p className="text-ink-soft">All done for today. Come back tomorrow.</p>
      ) : (
        <>
          <p className="text-ink-soft">
            {today.due} due · {today.fresh} new · about {today.minutes} min
          </p>
          {today.due > MAX_REVIEWS && (
            <p className="text-[0.9rem] text-ink-soft">
              Sessions take {MAX_REVIEWS} reviews at a time.
            </p>
          )}
          <button
            type="button"
            // Not after a choice: the student is still at the picker.
            autoFocus={!perDay.changed}
            disabled={starting || perDay.saving}
            onClick={onStart}
            className={`${primaryButton} mt-2`}
          >
            Start
          </button>
        </>
      )}
      <label className="mt-6 flex items-center gap-3 text-ink-soft">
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
    </section>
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
