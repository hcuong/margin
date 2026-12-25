// The study page: Today, then a session, then its summary.
import { useEffect, useState } from 'react'
import { startSession, summarize } from '#/lib/learning/session'
import type { Session } from '#/lib/learning/session'
import type { StudyCard, StudyCourse, Today } from '#/lib/study/queries'
import { ReviewSaver } from './saver'
import type { PendingReview, SaverStatus } from './saver'
import { SessionSummary } from './SessionSummary'
import { StudySession } from './StudySession'
import { TodayPanel } from './TodayPanel'

type Phase =
  | { name: 'today' }
  | { name: 'starting' }
  /** Left a session early; the last answers are still being saved. */
  | { name: 'leaving' }
  | { name: 'studying'; session: Session; cards: Map<string, StudyCard> }
  | { name: 'done'; session: Session; cards: Map<string, StudyCard> }

export function StudyPage({
  course,
  today,
  loadCards,
  save,
  makeId = () => crypto.randomUUID(),
  random = Math.random,
  onNewPerDay,
  onFinished,
  layout = (page) => page,
}: {
  course: StudyCourse
  today: Today
  loadCards: () => Promise<{ due: StudyCard[]; fresh: StudyCard[] }>
  save: (review: PendingReview) => Promise<unknown>
  makeId?: () => string
  /** Picks the quick checks. */
  random?: () => number
  /** Saves new words a day and reloads today's counts. */
  onNewPerDay: (count: number) => Promise<void>
  /** Back to Today: reload today's counts. */
  onFinished: () => void
  /** The header around every phase but the session, which has the screen. */
  layout?: (page: React.ReactNode) => React.ReactNode
}) {
  const [phase, setPhase] = useState<Phase>({ name: 'today' })
  const [error, setError] = useState(false)
  const [status, setStatus] = useState<SaverStatus>({
    pending: 0,
    failed: false,
  })
  const [saver] = useState(() => new ReviewSaver(save, { onChange: setStatus }))
  // Opened and closed with the page; React in dev does this twice.
  useEffect(() => {
    saver.open()
    return () => saver.close()
  }, [saver])

  function backToToday() {
    onFinished()
    setPhase({ name: 'today' })
  }

  // Until every answer is saved, Start could bring back an answered card.
  const saved = status.pending === 0
  useEffect(() => {
    if (phase.name === 'leaving' && saved) backToToday()
  })

  async function start() {
    setPhase({ name: 'starting' })
    setError(false)
    try {
      const { due, fresh } = await loadCards()
      const cards = new Map([...due, ...fresh].map((card) => [card.id, card]))
      const session = startSession(
        due.map((card) => card.id),
        fresh.map((card) => card.id),
        random,
      )
      if (session.queue.length === 0) backToToday()
      else setPhase({ name: 'studying', session, cards })
    } catch {
      setError(true)
      setPhase({ name: 'today' })
    }
  }

  if (phase.name !== 'studying' && phase.name !== 'done') {
    return layout(
      <>
        <TodayPanel
          course={course}
          today={today}
          starting={phase.name !== 'today'}
          onStart={() => void start()}
          onNewPerDay={onNewPerDay}
        />
        {error && (
          <p role="alert" className="mt-3 text-flag">
            Couldn't load today's cards. Try again.
          </p>
        )}
        {phase.name === 'leaving' &&
          (status.failed ? (
            <p role="alert" className="mt-3 text-flag">
              Couldn't save your answers. Check your connection.
            </p>
          ) : (
            <p className="mt-3 text-ink-soft">Saving your answers…</p>
          ))}
      </>,
    )
  }

  if (phase.name === 'studying') {
    return (
      <main className="mx-auto max-w-3xl px-5 py-1">
        <StudySession
          initial={phase.session}
          cards={phase.cards}
          language={course.language}
          translationLang={course.translation}
          blocked={status.failed}
          onAnswer={(answered) => saver.add({ id: makeId(), ...answered })}
          onDone={(session) => setPhase({ ...phase, name: 'done', session })}
          onLeave={() =>
            saved ? backToToday() : setPhase({ name: 'leaving' })
          }
        />
      </main>
    )
  }

  return layout(
    <SessionSummary
      summary={summarize(phase.session)}
      cards={phase.cards}
      saving={!saved}
      onBack={backToToday}
    />,
  )
}
