// One study session's queue. Due reviews come first, then new words. Every card
// is the same: remember it, look, then Again or Good. Again brings it back a few
// cards later, until it gets Good.
import type { Grade } from './grade'

/** Reviews in one session; the rest wait for the next. */
export const MAX_REVIEWS = 100
/** Other steps before a card comes back. */
export const REPEAT_GAP = 3

/** How often a due review is a quick check: it asks the student to type. */
export const QUICK_CHECK_RATE = 0.1

/**
 * `new`: the first look at a new word. `learning`: came back after Again.
 * `review`: due today. `check`: due today, as a quick check.
 */
export type Step = {
  cardId: string
  kind: 'new' | 'learning' | 'review' | 'check'
}

export type Session = {
  queue: Step[]
  /** The new words this session started with. */
  newIds: string[]
  /** Every answer that counts (see `counts`), in order. */
  answers: { cardId: string; grade: Grade }[]
}

export function startSession(
  dueIds: string[],
  newIds: string[],
  random: () => number = Math.random,
): Session {
  return {
    queue: [
      ...dueIds.slice(0, MAX_REVIEWS).map((cardId) => ({
        cardId,
        kind:
          random() < QUICK_CHECK_RATE
            ? ('check' as const)
            : ('review' as const),
      })),
      ...newIds.map((cardId) => ({ cardId, kind: 'new' as const })),
    ],
    newIds,
    answers: [],
  }
}

/**
 * Whether an answer says anything about the student's memory, and so is saved.
 * Again on the first look at a new word doesn't: they had never seen it, and
 * saving it would mark the word as hard for good.
 */
export function counts(step: Step, grade: Grade): boolean {
  return !(step.kind === 'new' && grade === 'again')
}

function later(queue: Step[], step: Step): Step[] {
  const at = Math.min(REPEAT_GAP, queue.length)
  return [...queue.slice(0, at), step, ...queue.slice(at)]
}

/** Moves past the current step. */
export function answer(session: Session, grade: Grade): Session {
  const step = session.queue.at(0)
  const rest = session.queue.slice(1)
  if (!step) throw new Error('The session is over.')
  return {
    ...session,
    queue:
      grade === 'again'
        ? later(rest, { cardId: step.cardId, kind: 'learning' })
        : rest,
    answers: counts(step, grade)
      ? [...session.answers, { cardId: step.cardId, grade }]
      : session.answers,
  }
}

/** Cards left of each kind, the current one included. */
export function remaining(session: Session) {
  const left = { new: 0, learning: 0, review: 0 }
  for (const { kind } of session.queue)
    left[kind === 'check' ? 'review' : kind]++
  return left
}

export type Summary = {
  /** Reviewed cards, without the new words. */
  reviews: number
  /** Reviews that got Good the first time. */
  remembered: number
  newWords: number
  /** Cards missed at least once, in the order first missed. */
  missed: string[]
}

export function summarize(session: Session): Summary {
  const fresh = new Set(session.newIds)
  const first = new Map<string, Grade>()
  const missed: string[] = []
  for (const { cardId, grade } of session.answers) {
    if (!first.has(cardId)) first.set(cardId, grade)
    if (grade === 'again' && !missed.includes(cardId)) missed.push(cardId)
  }
  const reviewed = [...first].filter(([cardId]) => !fresh.has(cardId))
  return {
    reviews: reviewed.length,
    remembered: reviewed.filter(([, grade]) => grade === 'good').length,
    newWords: first.size - reviewed.length,
    missed,
  }
}
