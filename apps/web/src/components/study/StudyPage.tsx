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
      if (session.queue.length === 0) {
        onFinished()
        setPhase({ name: 'today' })
      } else setPhase({ name: 'studying', session, cards })
    } catch {
      setError(true)
      setPhase({ name: 'today' })
    }
  }

  if (phase.name === 'today' || phase.name === 'starting') {
    return (
      <>
        <TodayPanel
          course={course}
          today={today}
          starting={phase.name === 'starting'}
          onStart={() => void start()}
          onNewPerDay={onNewPerDay}
        />
        {error && (
          <p role="alert" className="mt-3 text-flag">
            Couldn't load today's cards. Try again.
          </p>
        )}
      </>
    )
  }

  if (phase.name === 'studying') {
    return (
      <StudySession
        initial={phase.session}
        cards={phase.cards}
        language={course.language}
        translationLang={course.translation}
        blocked={status.failed}
        onAnswer={(answered) => saver.add({ id: makeId(), ...answered })}
        onDone={(session) => setPhase({ ...phase, name: 'done', session })}
      />
    )
  }

  return (
    <SessionSummary
      summary={summarize(phase.session)}
      cards={phase.cards}
      saving={status.pending > 0}
      onBack={() => {
        onFinished()
        setPhase({ name: 'today' })
      }}
    />
  )
}
