# Classroom cards: Anki decks, taught by teachers

Status: draft for review · 2026-12-14

## Why

Teachers want their students to build a daily vocabulary habit, and they want to
see who is actually doing it. Anki already does spaced repetition well. But
students find it hard to set up, and teachers can't see inside it. This app takes
the part of Anki that works (cloze cards on a spaced schedule) and adds the part
Anki doesn't have: a teacher who picks the course and follows the class.

The spike (`/spike/today`, `/spike/review`) showed the card loop works: meaning +
example with a gap, type the word, see the answer with audio, come back later.

## Goals (v1)

1. **Courses built from Anki decks**, by us, locally.
2. **Users with three roles:** admin, teacher, student.
3. **Classes:** a teacher creates a class and picks a course; students join it.
4. **Learn and review cloze cards** like the spike's word card.
5. **Spaced repetition** with an open-source scheduler (FSRS).
6. **Teacher view**: who studied, how much, and which words the class misses.

## Non-goals (later, not v1)

- Importing decks inside the app. Teachers never see an `.apkg`.
- Lessons (listen / read / dictation). The spike keeps them for later.
- AI-generated courses, Renshuu-style lessons.
- Creating or editing cards in the app.
- Syncing with Anki, offline use, a mobile app.

## Anti-goals (this would be a failure even if it works)

- **Becoming Anki.** No note types, card templates, deck options or add-ons. A
  student opens the app and the only thing to do is today's cards.
- **Shipping content we don't have rights to.** The 4000 Essential English Words
  deck and book audio were fine for the local spike; they must not go to real
  students. Each course needs a deck the school owns or may use.

## How it works

### Roles

| Role    | Can do                                                                          |
| ------- | ------------------------------------------------------------------------------- |
| Admin   | Publish courses (from the local tool). Make someone a teacher. See all classes. |
| Teacher | Create a class, pick its course, see their students.                            |
| Student | Join a class, study, see their own streak.                                      |

### Building a course (local, by us)

A script in `pipeline/` (Python, like the spike's `build_anki.py`):

1. Reads an `.apkg` and a small per-deck config that says which Anki field is
   which card part:

   | Card part            | Example field in the 4000 deck |
   | -------------------- | ------------------------------ |
   | Word _(required)_    | Keyword                        |
   | Meaning _(required)_ | Explanation (before the →)     |
   | Example sentence     | Explanation (after the →)      |
   | Translation          | Short Vietnamese               |
   | Pronunciation (IPA)  | Transcription                  |
   | Word audio           | Keyword_Sound                  |
   | Example audio        | Example_Sound                  |
   | Image                | Image                          |

2. Cleans the text (HTML, `{{c1::…}}` marks), checks every card has a word, a
   meaning, and an example that contains the word, and writes a course folder:
   `course.json` + media.
3. A second command publishes the folder: cards to the database, media to
   storage. Publishing the same course again updates cards in place and keeps
   students' progress.

The card order in the deck is the order students meet new cards.

### Classes

- A teacher creates a class, gives it a name, and picks **one course** from the
  published list. The class gets a short **join code**.
- Students join with the code. A student can be in more than one class; their
  progress on a course is theirs, not the class's, so changing class doesn't
  reset it.
- No class settings. **New cards per day** is each student's own choice (default
  20; changed 2026-12-25, was a class setting).

### Study session

> How a card is studied and graded is replaced by
> `2026-12-25-simple-card-design.md`.

Each day: due reviews first, then up to N new cards.

- **New card, first time:** shown open (word, ▶ audio, meaning, example,
  translation, image). Student reads it and presses Next. A few cards later in
  the same session it comes back as a cloze.
- **Cloze (the spike's card):**
  - Front: the meaning, the example with the word blanked, the translation,
    the first letter as a hint, a text box. Check / Show answer.
  - Back: the word, IPA, ▶ word audio, the example with the word highlighted,
    ▶ example audio, image.
- **Grading is automatic:** the typed answer matches the word (or a form of it,
  like _arrives_ for _arrive_) → **Good**; wrong or "Show answer" → **Again**.
  No buttons to choose.
- A card rated Again comes back later in the same session, like Anki.
- End of session: a summary listing the missed words.

### Scheduler

[ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) (MIT, the FSRS
algorithm Anki itself now uses), default parameters, desired retention 0.9.
We only ever pass Again or Good. The app stores each card's FSRS state per
student and a log of every review, so parameters can be tuned later from real
data.

### Student screens

- **Today:** streak, "N cards due · M new · about X min", Start.
- **Study:** one card at a time; summary at the end.

### Teacher screens

- **Classes:** list, join code, course, Create class.
- **Class view:** one row per student: days active this week, streak, cards
  learned, reviews done, % right, last active.
- **Hard words:** the class's most-missed words.

### Admin screens

- Users (change role), courses (list), all classes.

## Constraints and stack

- Builds on the existing app: TanStack Start on Cloudflare Workers.
- Proposal: **D1** for data, **R2** for audio and images, **Better Auth** for
  sign-in.
- Data, roughly: `users` (role), `courses`, `cards` (course, position, word,
  meaning, example, translation, ipa, media keys), `classes` (teacher, course,
  join code), `class_members`, `card_states` (user, card, FSRS
  fields), `reviews` (user, card, time, rating).
- Days are counted in the student's local time zone, so a streak doesn't break
  at midnight UTC.

## Approaches considered

1. **Full Anki clone** (in-app import, note types, templates, 4 buttons).
   Familiar, but far bigger, and the options are what confuse students.
   Rejected.
2. **We build courses locally from Anki decks; teachers only pick one**
   _(chosen)_. All the messy deck handling stays with us; teachers and students
   see something simple.
3. **Teachers type words or use AI to make courses.** Later, as a second way to
   make a course.

For the scheduler: our spike's fixed ladder (1, 3, 7, 14, 30, 60 days) was
simple but ignores how hard each word is for each student. FSRS is open source,
proven in Anki, and costs no more to use. Chosen.

## Left to the builder

- Reading `.apkg` (older `collection.anki2` first; newer `collection.anki21b`
  is zstd-compressed).
- How publishing reaches D1/R2 (wrangler commands or an admin-only endpoint).
- Matching word forms when grading (the spike's `isVocabForm` is a start).
- How many cards later a new card's first cloze comes back.
- Exact screen layouts, using the reader's existing look.

## Open questions

1. ~~How do students get accounts?~~ Answered in
   `2026-12-15-classes-design.md`: with a class's join code, signing up with a
   username and password (no email).
2. Which deck will the first real class use, and do we have rights to it?
