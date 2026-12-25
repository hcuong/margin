// One card at a time: remember it, look, then Again or Good. Typing is always
// optional; a quick check only asks for it, so the teacher sees some answers.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ClozeBack, ClozeFront } from '#/components/cards/CardViews'
import { playAudio, stopAudio } from '#/components/cards/audio'
import { compareAnswer } from '#/lib/learning/compare'
import { acceptedAnswers, grade as gradeAnswer } from '#/lib/learning/grade'
import type { Grade } from '#/lib/learning/grade'
import { answer, counts, remaining } from '#/lib/learning/session'
import type { Session, Step } from '#/lib/learning/session'
import type { StudyCard } from '#/lib/study/queries'
import { primaryButton, secondaryButton } from '#/components/buttons'

export type Answered = {
  cardId: string
  grade: Grade
  /** What was typed; null when nothing was. */
  answer: string | null
  /** Whether the card asked the student to type. */
  quickCheck: boolean
  /** From the card appearing to its answer being shown. */
  durationMs: number
}

type Back = {
  typed: string | null
  right: boolean
  durationMs: number
}

const wide = 'flex-1 sm:min-w-36 sm:flex-none'

export function StudySession({
  initial,
  cards,
  language,
  translationLang,
  blocked,
  now = () => Date.now(),
  onAnswer,
  onDone,
  onLeave,
}: {
  initial: Session
  cards: Map<string, StudyCard>
  /** The course language, for grading. */
  language: string
  translationLang: string | null
  /** Saving is failing: hold the session at this card. */
  blocked: boolean
  now?: () => number
  onAnswer: (answered: Answered) => void
  onDone: (session: Session) => void
  /** Stop early. Answers so far are already with `onAnswer`. */
  onLeave: () => void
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
  useEffect(() => stopAudio, [])
  // Each side starts at the top, even after scrolling down to the picture.
  const showingBack = back !== null
  useLayoutEffect(() => {
    document.documentElement.scrollTop = 0
  }, [stepsDone, showingBack])

  const step = session.queue.at(0)
  const card = step ? cards.get(step.cardId) : undefined
  const isCheck = step?.kind === 'check'

  function reveal(text: string) {
    if (!step || !card) return
    const typedAnswer = text.trim() ? text : null
    setBack({
      typed: typedAnswer,
      right: gradeAnswer(typedAnswer, card, language) === 'good',
      durationMs: now() - shownAt.current,
    })
    playAudio(
      [card.wordAudio, card.meaningAudio, card.exampleAudio].filter(
        (file) => file !== null,
      ),
    )
  }

  function moveOn(grade: Grade) {
    if (!step || !back || blocked) return
    stopAudio()
    if (counts(step, grade)) {
      onAnswer({
        cardId: step.cardId,
        grade,
        answer: back.typed,
        quickCheck: isCheck,
        durationMs: back.durationMs,
      })
    }
    const after = answer(session, grade)
    setBack(null)
    setTyped('')
    setStepsDone((n) => n + 1)
    shownAt.current = now()
    if (after.queue.length === 0) onDone(after)
    else setSession(after)
  }

  // Keys on the back, as in Anki: 1 Again, 2 Good, Enter or Space Good.
  const onKey = useRef<(event: KeyboardEvent) => void>(() => undefined)
  useEffect(() => {
    onKey.current = (event) => {
      if (!back || event.ctrlKey || event.metaKey || event.altKey) return
      const confirm = event.key === 'Enter' || event.key === ' '
      if (event.repeat) {
        // Still held down from the front: don't press the focused button.
        if (confirm) event.preventDefault()
        return
      }
      if (confirm) {
        // A focused button (▶, Again, Good) does its own thing.
        const target = event.target
        if (target instanceof Element && target.closest('button, a')) return
        event.preventDefault()
        moveOn('good')
      } else if (event.key === '1' || event.key === '2') {
        // Or the digit lands in the next card's text box.
        event.preventDefault()
        moveOn(event.key === '1' ? 'again' : 'good')
      }
    }
  })
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey.current(event)
    window.addEventListener('keydown', listen)
    return () => window.removeEventListener('keydown', listen)
  }, [])

  if (!step || !card) return null

  const total = stepsDone + session.queue.length
  const label = isCheck ? 'Try typing this one' : undefined

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label="Back to Today"
          title="Back to Today"
          onClick={onLeave}
          className="-ml-3 inline-flex size-11 shrink-0 items-center justify-center rounded-full text-ink-soft hover:text-ink"
        >
          ✕
        </button>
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
      </div>

      {blocked && (
        <p role="alert" className="text-flag">
          Couldn't save your answers. Check your connection.
        </p>
      )}

      {back ? (
        <>
          <ClozeBack
            card={card}
            translationLang={translationLang}
            label={label}
            result={
              back.typed !== null &&
              (back.right ? (
                <Right typed={back.typed} />
              ) : (
                <Mismatch
                  typed={back.typed}
                  accepted={acceptedAnswers(card, language)}
                />
              ))
            }
          />
          <BottomBar session={session} current={step.kind}>
            <button
              type="button"
              disabled={blocked}
              onClick={() => moveOn('again')}
              className={`${secondaryButton} ${wide}`}
            >
              Again
            </button>
            <button
              type="button"
              autoFocus
              disabled={blocked}
              onClick={() => moveOn('good')}
              className={`${primaryButton} ${wide}`}
            >
              Good
            </button>
          </BottomBar>
        </>
      ) : (
        <form
          key={stepsDone}
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            reveal(typed)
          }}
        >
          <ClozeFront
            card={card}
            translationLang={translationLang}
            label={label}
            answer={
              <input
                autoFocus
                enterKeyHint="go"
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
                aria-label="Your answer"
                placeholder={isCheck ? 'Type the word' : 'Type it (optional)'}
                maxLength={200}
                autoComplete="off"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                className="h-10 w-full self-center rounded-lg border border-rule bg-paper px-3 font-book outline-none focus:border-tim sm:w-72"
              />
            }
          />
          <BottomBar session={session} current={step.kind}>
            <button
              type="submit"
              // Keeps the focus in the text box: losing it makes the picture
              // grow, which would move this button mid-tap.
              onMouseDown={(event) => event.preventDefault()}
              className={`${primaryButton} ${wide}`}
            >
              Show answer
            </button>
          </BottomBar>
        </form>
      )}
    </div>
  )
}

/** What is left, then the buttons. Stays in reach under a long card. */
function BottomBar({
  session,
  current,
  children,
}: {
  session: Session
  current: Step['kind']
  children: React.ReactNode
}) {
  const left = remaining(session)
  const now = current === 'check' ? 'review' : current
  return (
    <div className="sticky bottom-0 flex flex-col gap-2 bg-paper py-3">
      <ul
        aria-label="Cards left"
        className="flex justify-center gap-4 text-[0.85rem] text-ink-soft"
      >
        {(['new', 'learning', 'review'] as const).map((kind) => (
          <li
            key={kind}
            aria-current={kind === now || undefined}
            className="aria-[current]:font-semibold aria-[current]:text-ink"
          >
            {left[kind]} {kind}
          </li>
        ))}
      </ul>
      <div className="flex justify-center gap-3">{children}</div>
    </div>
  )
}

function Right({ typed }: { typed: string }) {
  return (
    <p role="status" className="text-center text-tim">
      <span role="img" aria-label="Right">
        ✓
      </span>{' '}
      <em className="font-book">{typed}</em>
    </p>
  )
}

/**
 * What was typed above the right answer, one column per letter. The columns
 * wrap together, so a long answer stays lined up.
 */
function Mismatch({ typed, accepted }: { typed: string; accepted: string[] }) {
  const { right, columns } = compareAnswer(typed, accepted)
  return (
    <div role="status" className="flex min-w-0 justify-center gap-2">
      <p className="sr-only">
        Wrong. You typed {typed.trim()}. The answer is {right}.
      </p>
      <span aria-hidden className="book-text text-flag">
        ✗
      </span>
      <div aria-hidden className="book-text flex min-w-0 flex-wrap">
        {columns.map((column, i) => (
          <span key={i} className="flex flex-col items-center">
            <span className={column.same ? undefined : wrongLetter(column)}>
              {column.typed === null ? '·' : visible(column.typed)}
            </span>
            <span
              className={
                column.same || column.right === null
                  ? undefined
                  : 'font-semibold underline underline-offset-4'
              }
            >
              {visible(column.right ?? ' ')}
            </span>
          </span>
        ))}
      </div>
    </div>
  )
}

const wrongLetter = (column: { typed: string | null }) =>
  column.typed === null ? 'text-flag' : 'text-flag underline underline-offset-4'

/** A plain space would take up no room on its own. */
const visible = (letter: string) => (letter === ' ' ? '\u00a0' : letter)
