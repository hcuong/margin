# Study Loop Implementation Plan

**Goal:** A signed-in admin studies a course: a Today screen, a session of due
reviews and new cards, automatic grading, FSRS scheduling, every answer saved.
Local only.

**Spec:** `docs/superpowers/specs/2026-12-15-study-loop-design.md`

**Tech:** ts-fsrs 6 (MIT), drizzle-orm on D1, TanStack Start server functions,
a client-only route (`ssr: false`) so the browser's time zone is known when
the page loads, Vitest with `createTestEnv()`.

## Global constraints

- `src/lib/learning/` stays pure: no Workers, React or database imports.
  ts-fsrs is allowed there.
- Days start at 4 a.m. local (`DAY_STARTS_AT`); a day is a `YYYY-MM-DD`
  string. Times are ms since epoch.
- Ratings stored as numbers: 1 Again, 3 Good (ts-fsrs's values).
- The server grades. The browser's grade is for display only.
- Every study server function checks sign-in and `canStudy` itself.
- Streaks are per user and course (the Today screen is per course; the
  teacher view will read the same rows).
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Tasks

### 1. Tables

- `card_states` and `reviews` in `src/lib/db/schema.ts` (columns and indexes
  as in the spec; `card_states` references `cards` and `users`, `reviews`
  references `users`, both cascade on user delete). `pnpm db:generate`.
- Test (`schema.test.ts`): a state and a review can be stored and read back.
- Commit "Add study tables".

### 2. Learning logic

Tests first, one file each in `src/lib/learning/`:

- `grade.ts`: `normalizeAnswer`, `englishForms(word)`,
  `grade(answer | null, card, language) → 'good' | 'again'`.
- `days.ts`: `DAY_STARTS_AT`, `isTimeZone`, `localDay`, `addDays`,
  `startOfNextDay`, `streak`.
- `scheduler.ts`: `type CardState`, `review(state | null, rating, now)`.
- `session.ts`: `MAX_REVIEWS = 100`, `REPEAT_GAP = 3`,
  `startSession(dueIds, newIds)`, `answer(session, grade?)`, `summarize`.
- `estimate.ts`: `estimateMinutes(reviews, fresh)`.
- Commit "Add study logic".

### 3. Study queries

`src/lib/study/queries.ts`, tested against `createTestEnv()`:

- `getToday(db, { userId, courseId, now, timeZone })` → due count, new count,
  streak, estimate.
- `getSessionCards(db, …)` → up to 100 due cards (most overdue first), then
  the day's new cards in deck order; hidden cards never.
- `saveReview(db, { id, userId, courseId, cardId, answer, durationMs, now,
timeZone })` → grades, schedules, writes state and review in one batch;
  a known review id returns the earlier result and writes nothing.
- `src/lib/study/access.ts`: `canStudy(user, courseId)` (admins for now).
- Commit "Add study queries".

### 4. Server functions and route

- `src/lib/study/functions.ts`: `studyToday`, `studyCards`, `studySave`
  (zod-validated, time zone checked, sign-in and `canStudy` checked).
- `src/routes/study.$courseId.tsx`: `ssr: false`; signed out →
  `/login?redirect=…`, no access → `/no-access`, unknown course → 404.
- Commit with task 5.

### 5. Screens

`src/components/study/`, render-tested:

- `ClozeFront` gets an optional `answer` slot (the admin preview keeps the
  disabled box).
- `TodayPanel`, `StudySession` (queue, text box, Check / Show answer / Next,
  Enter, word audio on the back, progress bar), `SessionSummary`,
  `useReviewSaver` (saves in order, retries, reports failure; Next waits
  while saves are failing).
- "Study" link on the admin course page.
- Commit "Add the study screen".

### 6. Docs and checks

- `apps/web/AGENTS.md`: a Study section.
- `pnpm test && pnpm typecheck && pnpm lint && pnpm check`.
- By hand: `pnpm dev`, import a course, study, close mid-session, come back.
- Commit "Document the study loop".
