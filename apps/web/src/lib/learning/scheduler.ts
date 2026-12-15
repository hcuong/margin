// FSRS through ts-fsrs, with FSRS-6 (the version Anki uses) and no learning
// steps: every interval is whole days. Repeats within a session are the
// session's job (session.ts), not the scheduler's.
import { DefaultScheduler } from 'ts-fsrs'

/** The ratings we use. ts-fsrs also has Hard (2) and Easy (4). */
export const AGAIN = 1
export const GOOD = 3
export type Rating = typeof AGAIN | typeof GOOD

/** A card's FSRS state, as stored in `card_states`. Times are ms. */
export type CardState = {
  due: number
  stability: number
  difficulty: number
  state: number
  status: string
  scheduledDays: number
  learningStep: number
  reps: number
  lapses: number
  lastReview: number | null
}

let scheduler: ReturnType<typeof createScheduler> | undefined

type FsrsCard = Parameters<
  Awaited<ReturnType<typeof createScheduler>>['review']
>[0]['card']

function createScheduler() {
  return DefaultScheduler({
    version: 'FSRS-6',
    desiredRetention: 0.9,
    enableShortTerm: false,
    enableFuzz: true,
  })
}

/** The state after answering `cardId` with `rating` at `now`. */
export async function review(
  cardId: string,
  state: CardState | null,
  rating: Rating,
  now: number,
): Promise<CardState> {
  scheduler ??= createScheduler()
  const fsrs = await scheduler
  const at = new Date(now)
  const card = state
    ? {
        cardId,
        stability: state.stability,
        difficulty: state.difficulty,
        // Stored by this module, so they are ts-fsrs's own values.
        state: state.state as FsrsCard['state'],
        scheduleStatus: state.status as FsrsCard['scheduleStatus'],
        dueAt: new Date(state.due),
        lastReviewAt:
          state.lastReview === null ? null : new Date(state.lastReview),
        scheduledDays: state.scheduledDays,
        learningStep: state.learningStep,
        reps: state.reps,
        lapses: state.lapses,
      }
    : fsrs.newCard({ now: at, cardId })
  const next = fsrs.review({ card, grade: rating, now: at }).card
  return {
    due: next.dueAt.getTime(),
    stability: next.stability,
    difficulty: next.difficulty,
    state: next.state,
    status: next.scheduleStatus,
    scheduledDays: next.scheduledDays,
    learningStep: next.learningStep,
    reps: next.reps,
    lapses: next.lapses,
    lastReview: next.lastReviewAt ? next.lastReviewAt.getTime() : null,
  }
}
