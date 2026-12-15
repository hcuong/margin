import type { StudyCourse, Today } from '#/lib/study/queries'
import { MAX_REVIEWS } from '#/lib/learning/session'
import { primaryButton } from '#/components/buttons'

export function TodayPanel({
  course,
  today,
  starting,
  onStart,
}: {
  course: StudyCourse
  today: Today
  starting: boolean
  onStart: () => void
}) {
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
            autoFocus
            disabled={starting}
            onClick={onStart}
            className={`${primaryButton} mt-2`}
          >
            Start
          </button>
        </>
      )}
    </section>
  )
}
