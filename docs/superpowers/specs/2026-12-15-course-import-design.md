# Course format and import

Status: for approval · 2026-12-15

Part of `2026-12-14-classroom-cards-design.md` ("Building a course"). This spec
covers getting a course from an Anki deck into the app's database and storage.
Sign-in, classes, studying and all screens come in later specs.

## Why

Every later feature (study sessions, classes, the teacher view) needs real
courses in the database. Courses are built by us, locally, from Anki decks;
teachers only ever pick a finished course. All the messy deck handling stays
in our tools so teachers and students see something simple.

## Goals

1. **Build:** a Python command turns an `.apkg` plus a small per-course config
   into a self-contained course folder: `course.json` + `media/`.
2. **Format:** `course.json` is versioned, described once (in `apps/web`), and
   checked on both sides.
3. **Import:** a TypeScript command loads a course folder into D1 (course and
   cards) and R2 (media), on the local dev copy or on Cloudflare.
4. **Re-import is safe:** importing a course again updates cards in place
   (stable card IDs), never loses students' future progress, and hides cards
   that left the deck instead of deleting them.
5. **Media is served:** the web app serves imported media from R2 at
   `/media/<file>`.

## Non-goals

- Sign-in, roles, admin screens, an upload endpoint (approach B, later).
- Classes, card progress, reviews, study screens (later specs; their tables
  will reference `cards` by `(course_id, card_id)`).
- Editing cards in the app, AI-made courses, decks typed by teachers.
- Converting media (audio/images are kept as the deck has them).
- The newest Anki package format (`collection.anki21b`, zstd); see Build.

## Anti-goals

- **Losing student progress on re-import.** Card IDs must not change when a deck
  is edited and re-exported.
- **Deck content in git.** Decks, built courses and media stay out of the repo.
- **A course nobody may use reaching students silently.** Every course states
  its license; test courses are marked and can never be picked by a teacher.
- **Becoming Anki.** No note types, templates or deck options leak into the app;
  the config maps a deck onto our one card shape and that's it.

## Decisions already made

- **Database: D1** (SQLite) with **Drizzle** for the schema and migrations;
  chosen over Neon Postgres for cost (D1 comes with the Workers Paid plan we'll
  need anyway) and simplicity (one Cloudflare account, offline local dev).
  Drizzle keeps a later move to Postgres a schema port, not a rewrite.
- **Media: R2**, never in D1 or git. The database stores only file names.
- **Import approach: A**, a Node script on our machine using wrangler's
  `getPlatformProxy` to get the same D1/R2 bindings the app uses, local by
  default, Cloudflare with `--remote`.
- **Removed cards are hidden**, not deleted.
- **Test courses may go to Cloudflare** (the user is fine pushing the 4000
  Essential Words deck for testing), but they're marked `testOnly`.

## Approaches considered (import)

1. **Node script with wrangler bindings** _(chosen)_. Same D1/R2 API as the app,
   local and remote with one code path, fast batched writes, no sign-in needed.
   Its validation and upload code can back an admin endpoint later.
2. **Admin upload endpoint in the app.** Right once there's an admin screen, but
   needs sign-in and roles first.
3. **Wrangler CLI commands** (`d1 execute` with a SQL file, `r2 object put` per
   file). Simplest to write; one process per file makes a 2,400-file deck take
   ~40 minutes, with no checks.

## How it works

```
pipeline/courses/<id>.toml ─┐
pipeline/decks/<deck>.apkg ─┴─> uv run margin-course build <id>
                                   └─> pipeline/out/<id>/course.json + media/ + report.txt
                                            │
                     pnpm course:import pipeline/out/<id> [--remote]
                                            ├─> D1: courses, cards
                                            └─> R2 margin-media: media/<file>
web app: GET /media/<file> ─> R2
```

### 1. Course config (committed)

`pipeline/courses/<course-id>.toml`. Configs contain no deck content, so they
are committed; the decks they point at (`pipeline/decks/`) are gitignored.

```toml
id = "essential-words-1"            # stable; becomes the course id
title = "4000 Essential English Words 1"
deck = "decks/4000-essential-1.apkg" # relative to pipeline/
language = "en"
translation = "vi"                  # optional
license = "Not licensed for students; local testing only"
test_only = true                    # default false
note_type = "4000Book1"             # needed only if the deck has several note types
order = "№"                         # optional numeric field; default: note creation order

[fields]                            # Anki field names; word, meaning and example required
word = "Keyword"
meaning = { field = "Explanation", before = "→" }
example = { field = "Explanation", after = "→" }
translation = "Short Vietnamese"
ipa = "Transcription"
word_audio = "Keyword_Sound"
meaning_audio = "Meaning_Sound"
example_audio = "Example_Sound"
image = "Image"
```

A field mapping is either a field name or `{ field, before }` / `{ field, after }`
to take the text before or after the first occurrence of a separator.

### 2. Build (Python, `pipeline/`)

Command: `uv run margin-course build <course-id>` (reads
`courses/<course-id>.toml`, writes `out/<course-id>/`, replacing what was there).

1. **Read the package.** An `.apkg` is a zip. Support `collection.anki21` and
   `collection.anki2` (SQLite) with the JSON `media` map. If the package only has
   `collection.anki21b`, stop with: _"This deck uses the newest Anki format.
   Re-export it from Anki with 'Support older Anki versions' ticked."_ Field
   names come from the note type definitions in the collection.
2. **Pick notes** of the configured note type (or the only one). Order by the
   `order` field (numeric) if set, else by note ID (creation order). Each
   note becomes one card; its **card ID is the note's `guid`**, which Anki keeps
   across edits and exports.
3. **Clean text fields:** strip HTML tags, unescape entities, remove
   `{{c1::text::hint}}` marks keeping `text`, remove `[sound:…]` tags, collapse
   whitespace, trim. Apply `before`/`after` splits after cleaning.
4. **Find the word in the example and the meaning** (`exampleWord`,
   `meaningWord`): the exact text the card blanks out, so the front never gives
   the answer away. (In the 4000 deck the word appears inside its own meaning
   in every note: "When someone is {{c1::afraid}}, they feel fear.") For each of
   the two texts, after any `before`/`after` split of the raw field:
   - If that part had a `{{c1::…}}` mark, use its text.
   - Else find the first token that is a form of the word: same word
     case-insensitively, or the word plus an ending (`s`, `es`, `ed`, `d`,
     `ing`, `er`, `est`, `ly`), with `y`→`i` and dropped final `e` (`arrive` →
     `arriving`), and a doubled final consonant (`stop` → `stopped`). For a
     multi-word entry (`look after`), match the words in sequence, inflecting
     the first.
   - `exampleWord` is required (a card without it is left out); `meaningWord`
     is optional (a meaning that doesn't contain the word has nothing to hide).
5. **Media:** audio fields take the first `[sound:name]`; the image field takes
   the first `<img src="name">`. Copy each file to `media/` named
   `<sha256 of contents>.<original extension, lowercased>`. A reference to a file
   the package doesn't contain is dropped with a warning.
6. **Check every card:** `word`, `meaning` and `example` non-empty, and
   `exampleWord` found. A card that fails is **left out** and listed in
   `report.txt` with the reason; the build still succeeds. Build fails (exit 1)
   only if the config is invalid, the deck can't be read, or zero cards pass.
7. **Write `course.json`** and check it against the JSON Schema exported by
   `apps/web` (see Format) before finishing. Print a summary: cards written,
   cards left out, media files, warnings.

### 3. Format: `course.json` (version 1)

```json
{
  "format": 1,
  "id": "essential-words-1",
  "title": "4000 Essential English Words 1",
  "language": "en",
  "translation": "vi",
  "license": "Not licensed for students; local testing only",
  "testOnly": true,
  "cards": [
    {
      "id": "Hx7%k2[aQ",
      "word": "arrive",
      "meaning": "to reach a place",
      "example": "We arrived at the station at noon.",
      "exampleWord": "arrived",
      "meaningWord": null,
      "translation": "đến nơi",
      "ipa": "/əˈraɪv/",
      "wordAudio": "3f9a…c1.mp3",
      "meaningAudio": "c41e…09.mp3",
      "exampleAudio": "77d0…2b.mp3",
      "image": "8b20…7e.jpg"
    }
  ]
}
```

- Required: `format` (= 1), `id` (lowercase letters, digits, `-`), `title`,
  `language`, `license` (non-empty), `testOnly`, `cards` (≥ 1); per card `id`,
  `word`, `meaning`, `example`, `exampleWord` (must occur in `example`).
  Optional: `meaningWord` (must occur in `meaning` when set), `translation`
  (course and card), `ipa`, `wordAudio`,
  `meaningAudio`, `exampleAudio`, `image`. (`meaningAudio` isn't used by the
  card yet; it's kept so later card types can play the meaning.)
- Card order in the array is the order students meet new cards. Card `id`s are
  unique within the course.
- Media values are file names in the folder's `media/`, matching
  `^[0-9a-f]{64}\.[a-z0-9]+$`.
- **Source of truth:** a zod schema in `apps/web/src/lib/courses/format.ts`. A
  generated `apps/web/src/lib/courses/course.schema.json` (zod's JSON Schema
  export) is committed; a web test fails if it's out of date. The pipeline
  validates against that file (`jsonschema` package).

### 4. Database (D1, Drizzle)

Schema in `apps/web/src/lib/db/schema.ts`; migrations generated by drizzle-kit
into `apps/web/migrations/` and applied with wrangler.

```
courses
  id           text primary key
  title        text not null
  language     text not null
  translation  text
  license      text not null
  test_only    integer (bool) not null
  format       integer not null
  imported_at  integer (ms) not null

cards
  course_id      text not null → courses.id
  id             text not null              -- Anki note guid
  position       integer not null           -- index in course.json
  word, meaning, example, example_word   text not null
  meaning_word, translation, ipa, word_audio, meaning_audio, example_audio, image   text
  hidden         integer (bool) not null default 0
  updated_at     integer (ms) not null
  primary key (course_id, id)
  index (course_id, hidden, position)
```

### 5. Import (TypeScript, `apps/web`)

Command: `pnpm course:import <folder> [--remote] [--yes]` from the repo root
(paths resolved from where it was run).

1. **Check the folder:** `course.json` passes the zod schema; every media file
   it names exists in `media/` and its SHA-256 matches its name. Any problem →
   list them all, change nothing, exit 1.
2. **Target:** local D1/R2 by default (the same `.wrangler` state `pnpm dev`
   uses). With `--remote`, print the course, card count and "Cloudflare
   (remote)" and ask for `y` unless `--yes`.
3. **Check the database is migrated** (tables exist) or stop with "run
   `pnpm db:migrate` (or `db:migrate:remote`) first".
4. **Media:** for each file, skip if `media/<file>` already exists in R2,
   otherwise put it with its content type (from the extension) and
   `Cache-Control: public, max-age=31536000, immutable`. Never delete from R2:
   other courses may share a file.
5. **Cards:** upsert the course row; upsert every card by `(course_id, id)`
   with its new `position` and fields and `hidden = 0`; set `hidden = 1` on
   this course's cards that are not in the file. Writes go in D1 batches.
6. **Print a summary:** cards added / updated / hidden / unchanged, media
   uploaded / already there, and the target.

Media goes first, so a card never points at a file that isn't in R2 yet. If the
import stops part-way, running it again finishes the job (every step is
idempotent).

### 6. Serving media

Route `GET /media/<file>` in `apps/web` reads `media/<file>` from R2 and
returns it with its stored content type and cache header; `404` if missing or
if the name doesn't match the media name pattern. Public for now (there's no
sign-in yet); a later spec may require a signed-in user, which doesn't change
any URLs.

### 7. Cloudflare setup

- `apps/web/wrangler.jsonc` gets a D1 binding `DB` (database `margin`) and an
  R2 binding `MEDIA` (bucket `margin-media`).
- Creating the real database and bucket on Cloudflare (`wrangler login`,
  `wrangler d1 create margin`, `wrangler r2 bucket create margin-media`) is done
  once **by the user**; the plan stops and asks for the database ID.
  Everything else works locally before that.
- Scripts: `db:generate` (drizzle-kit), `db:migrate` (local),
  `db:migrate:remote`, `course:import`; root shortcuts for `db:migrate*` and
  `course:import`, plus `pnpm course:build <id>` → `uv run margin-course build`.

## Testing

- **Pipeline (pytest):** tests build a tiny `.apkg` in a temp folder (SQLite +
  zip, made-up words and generated bytes for media), never a real deck. Cover:
  field mapping incl. `before`/`after`, cleaning, `exampleWord` and
  `meaningWord` (cloze mark in the right half of a split field, inflections,
  multi-word, example not found → left out, meaning not found → null), media hashing and missing
  media, ordering, `anki21b`-only package message, output passes the schema.
- **Web (Vitest):** format schema (valid/invalid cases, `exampleWord` must occur
  in `example`), schema file up to date, import against real local D1/R2 from
  `getPlatformProxy` with persistence off: first import, re-import with a
  changed card, a removed card (hidden) and a returning card (un-hidden),
  shared media not re-uploaded, bad hash rejected with nothing written. Media
  route: served with headers, 404 for missing and for bad names.

## Left to the builder

- How the import script runs TypeScript (e.g. `tsx`) and how it switches
  bindings to remote (e.g. a generated config with `remote: true`).
- D1 batch sizes; exact Drizzle column helpers.
- Content-type table for media extensions.
- Report and summary wording.

## Open questions

- Which deck the first real class uses, and its license (from the
  classroom-cards spec). Until then, courses are `testOnly`.
