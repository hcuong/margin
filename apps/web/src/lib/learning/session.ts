// One study session's queue. Due reviews come first, then new cards. A new
// card is shown open, then comes back as a cloze a few steps later; a missed
// cloze comes back a few steps later until it is answered right.
import type { Grade } from './grade'

/** Reviews in one session; the rest wait for the next. */
export const MAX_REVIEWS = 100
/** Other steps before a card comes back. */
export const REPEAT_GAP = 3

export type Step = { cardId: string; view: 'open' | 'cloze' }

export type Session = {
  queue: Step[]
  /** Every cloze answer so far, in order. */
  answers: { cardId: string; grade: Grade }[]
}

export function startSession(dueIds: string[], newIds: string[]): Session {
  return {
    queue: [
      ...dueIds
        .slice(0, MAX_REVIEWS)
        .map((cardId) => ({ cardId, view: 'cloze' as const })),
      ...newIds.map((cardId) => ({ cardId, view: 'open' as const })),
    ],
    answers: [],
  }
}

function later(queue: Step[], step: Step): Step[] {
  const at = Math.min(REPEAT_GAP, queue.length)
  return [...queue.slice(0, at), step, ...queue.slice(at)]
}

/**
 * Moves past the current step. An open card takes no grade; a cloze needs
 * one.
 */
export function answer(session: Session, grade?: Grade): Session {
  const step = session.queue.at(0)
  const rest = session.queue.slice(1)
  if (!step) throw new Error('The session is over.')
  if (step.view === 'open') {
    if (grade) throw new Error('An open card is not graded.')
    return {
      ...session,
      queue: later(rest, { cardId: step.cardId, view: 'cloze' }),
    }
  }
  if (!grade) throw new Error('A cloze needs a grade.')
  return {
    queue: grade === 'again' ? later(rest, step) : rest,
    answers: [...session.answers, { cardId: step.cardId, grade }],
  }
}

export type Summary = {
  /** Cards answered at least once. */
  cards: number
  rightFirstTime: number
  /** Cards missed at least once, in the order first missed. */
  missed: string[]
}

export function summarize(session: Session): Summary {
  const first = new Map<string, Grade>()
  const missed: string[] = []
  for (const { cardId, grade } of session.answers) {
    if (!first.has(cardId)) first.set(cardId, grade)
    if (grade === 'again' && !missed.includes(cardId)) missed.push(cardId)
  }
  return {
    cards: first.size,
    rightFirstTime: [...first.values()].filter((g) => g === 'good').length,
    missed,
  }
}
