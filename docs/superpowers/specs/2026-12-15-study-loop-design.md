# Study loop: today's cards, graded and scheduled

Status: for approval · 2026-12-15 · local only

> Partly replaced by `2026-12-25-simple-card-design.md`: the open view, required
> typing, grading every answer automatically, and the summary.

Part of `2026-12-14-classroom-cards-design.md` (study session, scheduler,
student screens). Follows `2026-12-15-admin-sign-in-design.md`, which added
sign-in and the card views. This spec adds the study loop itself: a signed-in
user studies one course, answers are graded, FSRS schedules the next review,
and every answer is saved.

## Why

1. **It is the product.** Everything else (classes, the teacher view) reports
   on what this loop records. Until it exists there is nothing to report.
2. **It needs no new decisions.** Classes need open question 1 (how students
   get accounts). The study loop only needs a signed-in user and a course,
   both of which exist.
3. **Get the data shape right early.** The teacher view's "days active",
   "streak", "% right" and "hard words" all come from the review log designed
   here.

## Goals

1. **A Today screen** for a course: streak, "N due · M new · about X min", Start.
2. **A study session:** due reviews first, then up to 20 new cards. A new card
   is shown open first, then comes back as a cloze a few cards later.
3. **Automatic grading:** the typed answer matches the word or a form of it
   → Good; wrong or "Show answer" → Again.
4. **Same-session repeats:** a card rated Again comes back a few cards later,
   until it is answered right.
5. **FSRS scheduling** (ts-fsrs, desired retention 0.9) with one state per user
   and card, and a log of every answer.
6. **A summary** at the end: how many done, how many right, the missed words.

## Non-goals

- Classes, join codes, the new-cards-per-day setting (fixed at 10 here),
  teacher screens. The next spec adds them.
- Students using it. Only admins can study until classes decide who studies
  what (see Access).
- Grading buttons (Hard, Easy), undo, editing or suspending cards, a
  "too easy, never show again" option.
- Accepting typos ("almost right"). Exact answers or listed word forms only.
- Tuning FSRS parameters. Defaults now; the log makes tuning possible later.
- Offline study, the iOS app, a daily review cap.
- Notifications or reminders.

## Anti-goals

- **Becoming Anki.** No deck options, no learning-step settings, no buttons
  to rate yourself. The only thing to do is today's cards.
- **Losing answers.** Each answer is saved as it happens. Closing the tab
  mid-session loses nothing already answered.
- **Counting an answer twice.** A retried save must not log a second review.

## Approaches considered

For same-day repeats:

1. **Turn off FSRS's learning steps; the session repeats cards** _(chosen)_.
   ts-fsrs with `enable_short_term: false` gives whole-day intervals only. The
   session puts an Again card back a few cards later, by position, not by the
   clock. This is what the classroom-cards spec describes, it is easy to test,
   and it doesn't depend on how long a student pauses.
2. **Keep FSRS's learning steps (1 min, 10 min) and show cards when due.**
   This is how Anki works, but a session would then wait on the clock, or
   end with cards due "in 8 minutes" that the student never sees.

For where the session runs:

1. **In the browser, saving each answer to the server** _(chosen)_. The
   server sends the session's cards once; the queue logic (a pure function in
   `lib/learning/`) runs in the browser, so moving to the next card is
   instant. Each answer is a small save in the background.
2. **On the server, one request per card.** Simpler to trust, but every card
   waits on a round trip, and the session would need storing somewhere.

## Decisions made

- **Every cloze answer is one FSRS review**, rated Again (1) or Good (3).
  The open view is not a review. A card answered Again then Good in one
  session gets two reviews; FSRS's next due date comes from the last.
- **The server grades.** The browser sends what was typed (or that the answer
  was shown); the server runs the same grading function and decides the
  rating. The browser grades too, only to show the result at once.
- **A day starts at 4 a.m. in the student's time zone**, like Anki, so
  late-night study counts for the day before. The hour is one constant
  (`DAY_STARTS_AT = 4`); classes may make it a setting later. The browser sends its IANA time zone (`Intl` gives it) with each
  request; the server checks it is valid. Each review stores the local date
  it happened on, so streaks and "days active" never need recomputing.
- **"Due today"** means due before the next day starts (the next 4 a.m.,
  local time).
- **A session has at most 100 reviews**, the most overdue first, then the
  day's new cards. After a long break the Today screen still shows every due
  card, and Start begins the next 100.
- **New cards per day:** 20, and each student can change it per course on the
  Today screen (5, 10, 15, 20, 30 or 50; changed 2026-12-25, was 10). A change
  applies the same day. A card counts against a day's new cards on the day of its first review.
- **Access: admins only, through one function** (`canStudy(user, courseId)`).
  Classes replace its body with "is in a class using this course". This keeps
  test-only courses away from students even if this ships before classes.
- **Word audio plays once when the cloze back opens.** Other audio is on ▶.

## How it works

### Data (`src/lib/db/schema.ts`, one migration)

`card_states`: one row per user and card they have reviewed.

| Column                      | Notes                                         |
| --------------------------- | --------------------------------------------- |
| `user_id`                   | → `users.id`, delete cascades                 |
| `course_id`, `card_id`      | → `cards`                                     |
| `due`                       | ms since epoch                                |
| `stability`, `difficulty`   | FSRS, real                                    |
| `scheduled_days`, `reps`, … | the rest of ts-fsrs's `Card`, as plain fields |
| `last_review`               | ms                                            |
| `first_day`                 | `YYYY-MM-DD`, local day of the first review   |

Primary key `(user_id, course_id, card_id)`; index on
`(user_id, course_id, due)`.

`reviews`: one row per answer. Never updated.

| Column                 | Notes                                                |
| ---------------------- | ---------------------------------------------------- |
| `id`                   | made by the browser (UUID), so a retry is ignored    |
| `user_id`              | → `users.id`, delete cascades                        |
| `course_id`, `card_id` |                                                      |
| `reviewed_at`          | ms, server time                                      |
| `day`                  | `YYYY-MM-DD`, the student's local day                |
| `rating`               | 1 (Again) or 3 (Good)                                |
| `answer`               | what was typed; null when "Show answer" was pressed  |
| `duration_ms`          | time from the cloze appearing to Check, capped at 5m |

Indexes on `(user_id, course_id, day)` and `(course_id, card_id)` (the
teacher's hard words later).

Re-importing a course keeps card ids (Anki note guids), so states and reviews
survive. Hidden cards are left out of sessions, new or due.

### Learning logic (`src/lib/learning/`)

Plain functions, each with tests, no database or React:

- **`grade.ts`**: `grade(typed, card, language) → 'good' | 'again'`. Both
  sides are trimmed, lowercased, with curly quotes made straight and spaces
  collapsed. Right if the answer equals `word`, `exampleWord` or
  `meaningWord`. For English courses (`language` `en`), also the regular
  forms of `word`: `-s`/`-es`, `-ed`/`-d`, `-ing`, `y` → `-ies`/`-ied`,
  dropping a final `e` before `-ing`, and a doubled final consonant before
  `-ed`/`-ing`. The spike's `isVocabForm` accepted any word that starts with
  the answer (`hunt` → `hunter`); this is stricter on purpose. Empty input is
  not graded; Check does nothing.
- **`scheduler.ts`**: a wrapper around ts-fsrs (default parameters,
  `request_retention: 0.9`, `enable_short_term: false`, fuzz on).
  `review(state | null, rating, now) → state`, plus converting between
  ts-fsrs's `Card` and the table row.
- **`days.ts`**: `localDay(now, timeZone)` (the date, with days starting at
  4 a.m.), `startOfNextDay(now, timeZone)`,
  `isTimeZone(value)`, and `streak(days, today)`: consecutive days with a
  review, ending today or yesterday (a streak isn't broken until a whole day
  is missed).
- **`session.ts`**: the queue. `startSession(due, fresh)` puts due reviews
  first (oldest due first, at most 100), then new cards in deck order. Each step is a card
  and a view: `open` or `cloze`. After an `open` step, the card's cloze is put
  3 steps later. After a cloze answered Again, it goes back 3 steps later.
  (Near the end, "3 later" means last.) A cloze answered Good leaves the
  queue. The session also keeps the answers for the summary.
- **`estimate.ts`**: "about X min" from counts (a first guess: 10 s a review,
  30 s a new card, rounded up to whole minutes). `duration_ms` will let us
  check this later.

### Server (`src/lib/study/`)

Server functions, each checking sign-in and `canStudy`:

- **`getToday(courseId, timeZone)`** → course title, streak, due count, new
  count (the student's new cards per day minus new cards already started today, never below 0, never more
  than the cards left), estimate.
- **`startSession(courseId, timeZone)`** → up to 100 due cards and the new
  cards,
  with the fields the card views need.
- **`saveReview({ id, courseId, cardId, answer, durationMs, timeZone })`** →
  reads the card and its state, grades, runs the scheduler, then writes the
  state and the review in one D1 batch. If a review with that `id` already
  exists it does nothing and returns the earlier result.

The queries go in `src/lib/db/` (or next to the server functions), tested
against `createTestEnv()`.

### Screens

Route `/study/$courseId`, one page that moves between three states. The admin
course page gets a "Study" link to it. Signed out → `/login?redirect=…`; no
access → the existing no-access page; unknown course → 404.

**Today**

```
4000 Essential English Words
🔥 3-day streak
12 due · 10 new · about 7 min
[ Start ]
```

With more than 100 due: "240 due · 10 new" and below it "Sessions take 100
reviews at a time."

With nothing left: "All done for today. Come back tomorrow." and no Start.

**Study**: a thin progress bar (steps left) and one card:

- `open` view: the existing open card, with **Next**.
- `cloze` view: the existing cloze front with a working text box, **Check**
  (Enter) and **Show answer**. Then the cloze back, with "✓ Right" or
  "✗ You typed: _arive_" (or nothing typed, after Show answer), and **Next**
  (Enter). The word audio plays once.

Saves run in the background. A failed save is retried; if it still fails, a
bar says "Couldn't save your answers. Check your connection." and the
session stops at the next card until it works. Pending saves are kept in
memory only.

**Summary**

```
Done! 22 cards · 18 right the first time
Missed: arrive, decide, harm, …   (word and meaning)
[ Back to Today ]
```

Back to Today reloads it, normally showing "All done".

The card views stay display-only. The study page wraps them and adds the text
box behaviour. Nothing new in them reads the database.

## Testing

- `grade`: each accepted form, wrong words, empty input, case and spaces,
  curly apostrophes, multi-word words (`give up`), a non-English course
  getting exact matches only.
- `scheduler`: a new card rated Good is due in whole days; Again then Good on
  the same day gives one state with both counted; row conversion round-trips.
- `days`: local days across time zones and DST changes, 3:59 vs 4:00 a.m.,
  start of the next day,
  streaks with gaps, a streak that ended yesterday, invalid time zones.
- `session`: order, the 100-review cap, open → cloze 3 later, Again → back 3 later, near the
  end, a session of one card, the summary.
- Server, against `createTestEnv()`: no session / non-admin is refused; new
  count after some new cards today; hidden cards left out; a retried
  `saveReview` logs once; the server's rating ignores anything the browser
  claims.
- Study page: render tests for Check, Show answer and Enter.
- By hand: import a course, sign in as admin, study 10 new cards, close the
  tab mid-session and come back, check the rows in D1.

## Left to the builder

- Exact column types for the FSRS fields, and whether to store ts-fsrs's
  `state` enum as a number.
- How the browser makes review ids (`crypto.randomUUID()` is fine).
- Layout within the existing look.
- Whether `saveReview` returns the new due date (handy for testing; not
  shown).

## Open questions

None. Settled in review: the day starts at 4 a.m. (a class setting later),
and a session takes at most 100 reviews.
