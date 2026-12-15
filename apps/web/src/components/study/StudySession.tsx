// One card at a time. The browser grades at once for display; the server
// grades again when the answer is saved, and its rating is the one kept.
import { useEffect, useRef, useState } from 'react'
import {
  ClozeBack,
  ClozeFront,
  OpenCard,
  mediaUrl,
} from '#/components/cards/CardViews'
import { grade } from '#/lib/learning/grade'
import type { Grade } from '#/lib/learning/grade'
import { answer } from '#/lib/learning/session'
import type { Session } from '#/lib/learning/session'
import type { StudyCard } from '#/lib/study/queries'
import { primaryButton, secondaryButton } from '#/components/buttons'

export type Answered = {
  cardId: string
  answer: string | null
  durationMs: number
}

type Back = { grade: Grade; typed: string | null }

function playOnce(file: string) {
  try {
    void new window.Audio(mediaUrl(file)).play().catch(() => undefined)
  } catch {
    // No audio support: the ▶ buttons still show.
  }
}

export function StudySession({
  initial,
  cards,
  language,
  translationLang,
  blocked,
  now = () => Date.now(),
  onAnswer,
  onDone,
}: {
  initial: Session
  cards: Map<string, StudyCard>
  /** The course language, for grading. */
  language: string
  translationLang: string | null
  /** Saving is failing: hold the session at the next card. */
  blocked: boolean
  now?: () => number
  onAnswer: (answered: Answered) => void
  onDone: (session: Session) => void
}) {
  const [session, setSession] = useState(initial)
  const [back, setBack] = useState<Back | null>(null)
  const [typed, setTyped] = useState('')
  const [stepsDone, setStepsDone] = useState(0)
  // Set once, not on every render: `now()` is read when a card appears.
  const shownAt = useRef<number>(0)
  useEffect(() => {
    shownAt.current = now()
  }, [])

  const step = session.queue.at(0)
  const card = step ? cards.get(step.cardId) : undefined

  useEffect(() => {
    if (back && card?.wordAudio) playOnce(card.wordAudio)
  }, [back, card])

  if (!step || !card) return null

  function reveal(typedAnswer: string | null) {
    if (!step || !card) return
    const result = grade(typedAnswer, card, language)
    onAnswer({
      cardId: step.cardId,
      answer: typedAnswer,
      durationMs: now() - shownAt.current,
    })
    setBack({ grade: result, typed: typedAnswer })
  }

  function next() {
    const after = answer(
      session,
      step?.view === 'cloze' ? back?.grade : undefined,
    )
    setBack(null)
    setTyped('')
    setStepsDone((n) => n + 1)
    shownAt.current = now()
    if (after.queue.length === 0) onDone(after)
    else setSession(after)
  }

  const total = stepsDone + session.queue.length
  const nextButton = (
    <button
      type="button"
      autoFocus
      disabled={blocked}
      onClick={next}
      className={`${primaryButton} self-start`}
    >
      Next
    </button>
  )

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-3 text-[0.85rem] text-ink-soft">
        <div
          role="progressbar"
          aria-label="Progress"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={stepsDone}
          className="h-1.5 flex-1 overflow-hidden rounded-full bg-rule"
        >
          <div
            className="h-full bg-tim transition-[width]"
            style={{ width: `${(stepsDone / total) * 100}%` }}
          />
        </div>
        <span>{session.queue.length} left</span>
      </div>

      {blocked && (
        <p role="alert" className="text-flag">
          Couldn't save your answers. Check your connection.
        </p>
      )}

      {step.view === 'open' ? (
        <>
          <OpenCard card={card} translationLang={translationLang} />
          {nextButton}
        </>
      ) : back ? (
        <>
          <p
            className={back.grade === 'good' ? 'text-tim' : 'text-flag'}
            role="status"
          >
            {back.grade === 'good' ? (
              '✓ Right'
            ) : back.typed === null ? (
              '✗ Not this time'
            ) : (
              <>
                ✗ You typed: <em className="font-book">{back.typed}</em>
              </>
            )}
          </p>
          <ClozeBack card={card} translationLang={translationLang} />
          {nextButton}
        </>
      ) : (
        <ClozeFront
          card={card}
          translationLang={translationLang}
          answer={
            <form
              className="flex flex-wrap items-center gap-2"
              onSubmit={(event) => {
                event.preventDefault()
                if (typed.trim()) reveal(typed)
              }}
            >
              <input
                autoFocus
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
                aria-label="Your answer"
                placeholder="Type the word…"
                autoComplete="off"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                className="h-10 w-56 rounded-lg border border-rule bg-paper px-3 font-book outline-none focus:border-tim"
              />
              <button type="submit" className={primaryButton}>
                Check
              </button>
              <button
                type="button"
                onClick={() => reveal(null)}
                className={secondaryButton}
              >
                Show answer
              </button>
            </form>
          }
        />
      )}
    </div>
  )
}
