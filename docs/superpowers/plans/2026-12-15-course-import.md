# Course Format and Import Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a course from an Anki deck (Python), describe it as versioned `course.json`, and import it into D1 + R2 (TypeScript), local or on Cloudflare, with media served at `/media/<file>`.

**Architecture:** `apps/web` owns the format (zod → committed JSON Schema), the D1 schema (Drizzle), the import library + CLI (wrangler `getPlatformProxy` bindings) and the media route. `pipeline/` reads `.apkg` + a TOML config and writes `out/<id>/` (course.json, media/, report.txt), validating against the web's JSON Schema.

**Tech Stack:** zod 4, drizzle-orm + drizzle-kit (sqlite/D1), wrangler 4 (`getPlatformProxy`, `wrangler types`, `d1 migrations`), tsx, Vitest; Python 3.12, `tomllib`, `sqlite3`, `zipfile`, `jsonschema`, pytest.

**Spec:** `docs/superpowers/specs/2026-12-15-course-import-design.md`

## Global Constraints

- Never commit deck content, built courses or media; tests use made-up decks built in temp folders.
- Bindings: D1 `DB` (database `margin`, migrations in `apps/web/migrations`), R2 `MEDIA` (bucket `margin-media`). R2 key for a media file is `media/<file>`.
- Media file names match `^[0-9a-f]{64}\.[a-z0-9]+$` (SHA-256 of contents + lowercased original extension).
- `course.json` format 1; JSON keys camelCase; DB columns snake_case. Every optional value is present as `null` when missing.
- Card ID = Anki note `guid`. Removed cards → `hidden = 1`; never delete cards or R2 objects.
- Media cache header: `public, max-age=31536000, immutable`.
- Local target = the same `apps/web/.wrangler/state` that `pnpm dev` uses. `--remote` asks for `y` unless `--yes`.
- Creating Cloudflare resources and any remote write is done only with the user (Task 9 stops and asks).
- Commit messages end with a blank line then `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. A package holding both `collection.anki21` and a dummy `collection.anki2` (what modern Anki's "older versions" export makes) must read `anki21`. Test in Task 6.
2. A note whose separator is missing or HTML-encoded (`&rarr;`) must give a clear left-out reason or split correctly, never crash. Tests in Task 7.
3. An import interrupted after media but before cards, then re-run, must finish; a card that comes back after being hidden is un-hidden. Tests in Task 3.
4. A folder with a missing or wrong-hash media file must be rejected before anything is written to R2 or D1. Test in Task 3.
5. `/media/` requests with names like `../x`, `ABC.mp3` or `x` must 404 without reading R2. Test in Task 5.

---

### Task 1: Course format (zod + JSON Schema)

**Files:**

- Create: `apps/web/src/lib/courses/format.ts`, `apps/web/scripts/course-schema.ts`, `apps/web/src/lib/courses/course.schema.json` (generated)
- Modify: `apps/web/package.json` (deps `zod@^4`, dev `tsx`; script `course:schema: tsx scripts/course-schema.ts`)
- Test: `apps/web/src/lib/courses/format.test.ts`

**Interfaces:**

- Produces: `courseSchema` (zod), `type Course = z.infer<typeof courseSchema>`, `type CourseCard = Course['cards'][number]`, `MEDIA_NAME: RegExp`, `courseJsonSchema(): object` (= `z.toJSONSchema(courseSchema)` of the structural schema). The schema file path `apps/web/src/lib/courses/course.schema.json` is consumed by Task 8.

Schema (format 1): course `{ format: literal 1, id: /^[a-z0-9-]+$/, title: string≥1, language: string≥1, translation: string≥1 | null, license: string≥1, testOnly: boolean, cards: CourseCard[] (≥1) }`; card `{ id: string≥1, word, meaning, example, exampleWord: string≥1, meaningWord, translation, ipa: string≥1 | null, wordAudio, meaningAudio, exampleAudio, image: MEDIA_NAME | null }`. Extra keys rejected (`strict`). Refinements (not expressible in JSON Schema, so only in zod): `example` contains `exampleWord`; `meaning` contains `meaningWord` when set; card ids unique.

- [ ] **Step 1: Write failing tests** in `format.test.ts`: a valid course (one card, all optionals null) parses; each of these fails with a path naming the field: `format: 2`, `id: 'Bad Id'`, `license: ''`, `cards: []`, `exampleWord: 'leave'` with example `We arrived.`, `meaningWord: 'zz'`, `wordAudio: 'abc.mp3'`, two cards with the same id, an unknown key `foo`. Plus: `JSON.parse(readFileSync('src/lib/courses/course.schema.json'))` deep-equals `courseJsonSchema()`.
- [ ] **Step 2: Run** `pnpm --filter @margin/web test format` → FAIL (module missing).
- [ ] **Step 3: Implement** `format.ts`; `scripts/course-schema.ts` writes `JSON.stringify(courseJsonSchema(), null, 2) + '\n'` to the schema file. Run `pnpm --filter @margin/web course:schema`. Add `**/course.schema.json` to `.prettierignore`.
- [ ] **Step 4: Run** `pnpm test && pnpm typecheck && pnpm lint` → all pass.
- [ ] **Step 5: Commit** "Add course.json format and JSON Schema".

---

### Task 2: D1 schema, migrations, bindings, test env

**Files:**

- Create: `apps/web/src/lib/db/schema.ts`, `apps/web/drizzle.config.ts`, `apps/web/migrations/0000_*.sql` (generated), `apps/web/src/lib/testing/cf-env.ts`, `apps/web/worker-configuration.d.ts` (generated)
- Modify: `apps/web/wrangler.jsonc`, `apps/web/package.json`, `apps/web/tsconfig.json` (include the generated types), root `package.json`, `.prettierignore` and `eslint.config.js` ignores (`worker-configuration.d.ts`, `migrations/meta`)
- Test: `apps/web/src/lib/db/schema.test.ts`

**Interfaces:**

- Produces: Drizzle tables `courses`, `cards` (columns exactly as the spec's Database section, incl. `meaning_word`, `meaning_audio`; booleans `integer({ mode: 'boolean' })`; times `integer` ms; PK `(course_id, id)`; index `cards_course_hidden_position` on `(course_id, hidden, position)`).
- Produces: `type MarginEnv = { DB: D1Database; MEDIA: R2Bucket }`; `createTestEnv(): Promise<{ env: MarginEnv; dispose(): Promise<void> }>` — `getPlatformProxy({ persist: false, remoteBindings: false })` with migrations applied; `applyMigrations(db: D1Database): Promise<void>` reads `migrations/*.sql` in name order, splits on `--> statement-breakpoint`, runs each.

- [ ] **Step 1: Bindings + scripts.** `wrangler.jsonc`: `d1_databases: [{ binding: 'DB', database_name: 'margin', database_id: '00000000-0000-0000-0000-000000000000', migrations_dir: 'migrations' }]` (placeholder until Task 9), `r2_buckets: [{ binding: 'MEDIA', bucket_name: 'margin-media' }]`. Web scripts: `db:generate: drizzle-kit generate`, `db:migrate: wrangler d1 migrations apply margin --local`, `db:migrate:remote: wrangler d1 migrations apply margin --remote`, `cf-typegen: wrangler types`. Root shortcuts `db:migrate`, `db:migrate:remote` → `pnpm --filter @margin/web <same>`. Run `cf-typegen`.
- [ ] **Step 2: Write failing test** `schema.test.ts` (`// @vitest-environment node`): with `createTestEnv()`, insert a course and a card through Drizzle, read it back; inserting a second card with the same `(course_id, id)` throws; `hidden` defaults to `false`.
- [ ] **Step 3: Run** → FAIL (modules missing).
- [ ] **Step 4: Implement** `schema.ts`, `drizzle.config.ts` (dialect `sqlite`, schema path, out `migrations`), run `pnpm --filter @margin/web db:generate`, implement `cf-env.ts`.
- [ ] **Step 5: Run** `pnpm test && pnpm typecheck && pnpm lint && pnpm check` → pass; `pnpm db:migrate` → applies `0000_*` locally.
- [ ] **Step 6: Commit** "Add D1 schema for courses and cards".

---

### Task 3: Import library

**Files:**

- Create: `apps/web/src/lib/courses/folder.ts`, `apps/web/src/lib/courses/import.ts`, `apps/web/src/lib/media/content-type.ts`
- Test: `apps/web/src/lib/courses/folder.test.ts`, `apps/web/src/lib/courses/import.test.ts`, `apps/web/src/lib/media/content-type.test.ts`

**Interfaces:**

- Consumes: `courseSchema`, `Course`, `MEDIA_NAME` (Task 1); tables, `MarginEnv`, `createTestEnv` (Task 2).
- Produces:
  - `readCourseFolder(dir: string): Promise<{ course: Course; problems: string[] }>` — every problem listed (schema errors with paths, `media file missing: <name>`, `media hash mismatch: <name>`); `course` only meaningful when `problems` is empty.
  - `contentTypeFor(file: string): string` — mp3 `audio/mpeg`, ogg `audio/ogg`, wav `audio/wav`, m4a `audio/mp4`, jpg/jpeg `image/jpeg`, png `image/png`, gif `image/gif`, webp `image/webp`, svg `image/svg+xml`, else `application/octet-stream`.
  - `courseMedia(course: Course): string[]` — distinct media names.
  - `importCourse(env: MarginEnv, course: Course, readMedia: (name: string) => Promise<Uint8Array>, now?: number): Promise<ImportSummary>`; `type ImportSummary = { cardsAdded; cardsUpdated; cardsUnchanged; cardsHidden; mediaUploaded; mediaExisting: number }`. Order: media first (`head`, then `put` with `httpMetadata: { contentType, cacheControl }`), then course upsert, then cards in `DB.batch` chunks of 50; a card is "unchanged" when position, every field and `hidden=false` already match (no write, `updated_at` kept).

- [ ] **Step 1: Failing tests.**
  - `content-type.test.ts`: `x.MP3`→`audio/mpeg`, `x.jpeg`→`image/jpeg`, `x.bin`→`application/octet-stream`.
  - `folder.test.ts` (temp dirs): valid folder → no problems; missing file and a file whose name ≠ its SHA-256 → both reported in one call; invalid JSON → one problem, no throw.
  - `import.test.ts` (`// @vitest-environment node`, `createTestEnv`, made-up 3-card course): first import → added 3, media uploaded = distinct count, R2 object has content type and cache header; same import again → unchanged 3, uploaded 0; change one card's meaning and drop another → updated 1, hidden 1, unchanged 1, dropped card row still exists with `hidden=true`; import the original again → the dropped card is un-hidden (counted updated); interrupted import (pre-put the media into R2 only) then full import → cards added, media existing; two courses sharing a media file → second upload count 0.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** the three modules.
- [ ] **Step 4: Run** `pnpm test && pnpm typecheck && pnpm lint` → pass.
- [ ] **Step 5: Commit** "Add course import library".

---

### Task 4: Import command

**Files:**

- Create: `apps/web/scripts/course-import.ts`, `apps/web/src/lib/courses/cli.ts`
- Modify: `apps/web/package.json` (`course:import: tsx scripts/course-import.ts`), root `package.json` (`course:import: pnpm --filter @margin/web course:import`)
- Test: `apps/web/src/lib/courses/cli.test.ts`

**Interfaces:**

- Consumes: `readCourseFolder`, `importCourse`, `ImportSummary` (Task 3).
- Produces: `parseImportArgs(argv: string[], baseDir: string): { folder: string; remote: boolean; yes: boolean } | { error: string }` (folder resolved against `baseDir`; the script passes `process.env.INIT_CWD ?? process.cwd()`); `formatSummary(s: ImportSummary, target: 'local' | 'remote'): string`; `missingTables(db: D1Database): Promise<string[]>` (checks `courses`, `cards` in `sqlite_master`).

Script flow: parse → `readCourseFolder` (problems → print all, exit 1) → bindings: local `getPlatformProxy({ configPath: <apps/web>/wrangler.jsonc, remoteBindings: false })` (default persistence = dev's state); remote: write `.wrangler/tmp/remote.jsonc` = the config with `remote: true` on the `DB` and `MEDIA` bindings, `getPlatformProxy({ configPath: that, remoteBindings: true })`, after printing course id, title, card count, `testOnly`, "Cloudflare (remote)" and reading `y` from stdin unless `--yes` → `missingTables` non-empty → print "run `pnpm db:migrate` (or `db:migrate:remote`) first", exit 1 → `importCourse` with `readMedia` from `<folder>/media` → print `formatSummary` → `dispose()`.

- [ ] **Step 1: Failing tests:** `parseImportArgs(['out/x'], '/r')` → `{ folder: '/r/out/x', remote: false, yes: false }`; `['out/x', '--remote', '--yes']` → both true; `[]` and `['a', 'b']` and `['--bogus', 'a']` → `{ error }`. `formatSummary` contains each count and the target word. `missingTables` on a fresh unmigrated proxy → `['courses', 'cards']`, after `applyMigrations` → `[]`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** `pnpm test && pnpm typecheck && pnpm lint` → pass.
- [ ] **Step 5: Manual check:** `pnpm course:import /nonexistent` → lists a problem, exit 1, nothing written.
- [ ] **Step 6: Commit** "Add course import command".

---

### Task 5: Media route

**Files:**

- Create: `apps/web/src/lib/media/serve.ts`, `apps/web/src/routes/media.$file.ts`
- Test: `apps/web/src/lib/media/serve.test.ts`

**Interfaces:**

- Consumes: `MEDIA_NAME` (Task 1), `createTestEnv` (Task 2).
- Produces: `serveMedia(bucket: R2Bucket, file: string): Promise<Response>` — `404` without touching the bucket unless `MEDIA_NAME` matches; `404` if `media/<file>` is missing; else `200` with body, `Content-Type` from stored metadata, `Cache-Control` from stored metadata, `ETag` = `httpEtag`. The route: `createFileRoute('/media/$file')` with a server `GET` handler calling `serveMedia(env.MEDIA, params.file)` (`env` from `cloudflare:workers`).

- [ ] **Step 1: Failing tests:** stored file → 200 with body bytes, content type, cache header; valid-looking missing name → 404; `../x`, `ABC.mp3` (uppercase), `x` → 404 and a spy-wrapped bucket's `get` never called.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** `pnpm test && pnpm typecheck && pnpm lint && pnpm build` → pass.
- [ ] **Step 5: Commit** "Serve course media from R2".

---

### Task 6: Pipeline config and package reader

**Files:**

- Create: `pipeline/src/margin_pipeline/config.py`, `pipeline/src/margin_pipeline/apkg.py`, `pipeline/tests/apkg_factory.py`
- Test: `pipeline/tests/test_config.py`, `pipeline/tests/test_apkg.py`

**Interfaces:**

- Produces:
  - `FieldMap(field: str, before: str | None, after: str | None)`; `CourseConfig(id, title, deck: Path (resolved against pipeline/), language, translation: str | None, license, test_only: bool, note_type: str | None, order: str | None, fields: dict[str, FieldMap])`; `load_config(path: Path, root: Path) -> CourseConfig` raising `ConfigError(message)` for: missing required key, bad `id` (`^[a-z0-9-]+$`), unknown field key (allowed: `word, meaning, example, translation, ipa, word_audio, meaning_audio, example_audio, image`), missing `word`/`meaning`/`example`, both `before` and `after`.
  - `Note(id: int, guid: str, note_type: str, fields: dict[str, str])`; `Package(notes: list[Note], media: dict[str, Callable[[], bytes]])` (keyed by Anki file name); `read_package(path: Path) -> Package` raising `PackageError`. Prefers `collection.anki21` over `collection.anki2`; only `collection.anki21b` → the spec's exact message. Note types and field names from `col.models`; fields split on `\x1f`; `media` JSON maps zip entry → file name.
  - Test helper `make_apkg(path, notes: list[dict[str,str]], *, note_type='Test', fields: list[str], media: dict[str, bytes] = {}, collection='collection.anki21', dummy_anki2=False, guids=None)`.

- [ ] **Step 1: Failing tests:** config — a full valid TOML (the spec's example) loads with `FieldMap('Explanation', '→', None)` for meaning; each `ConfigError` case above. apkg — two notes round-trip (fields by name, guid, note type); `dummy_anki2=True` with real notes in `anki21` → reads the real notes; anki21b-only zip → `PackageError` with the spec's message; media callable returns the bytes; deck with two note types exposes both.
- [ ] **Step 2: Run** `pnpm pipeline:test` → FAIL. **Step 3: Implement.** **Step 4: Run** → pass.
- [ ] **Step 5: Commit** "Read course configs and Anki packages".

---

### Task 7: Text cleaning and finding the word

**Files:**

- Create: `pipeline/src/margin_pipeline/text.py`
- Test: `pipeline/tests/test_text.py`

**Interfaces:**

- Produces: `clean(raw: str) -> str`; `split_part(raw: str, sep: str, side: Literal['before','after']) -> str | None` (`None` when the separator isn't there; the separator also matches when written as an HTML entity); `cloze_text(raw: str) -> str | None` (text of the first `{{cN::text(::hint)?}}`); `find_word(text: str, word: str) -> str | None`; `sound_ref(raw) -> str | None` (first `[sound:x]`); `image_ref(raw) -> str | None` (first `<img src=…>`, any quotes).

`find_word` rule (case-insensitive, whole tokens `[A-Za-z']+`): token is a form of `w` if equal to `w`, `w+suf`, `w[:-1]+'i'+suf` when `w` ends in `y`, `w[:-1]+suf` when `w` ends in `e`, or `w+w[-1]+suf`, with `suf` in `s es ed d ing er est ly`. Multi-word `w`: first word inflected as above, following words exact and consecutive; return the original text from the first token's start to the last token's end.

- [ ] **Step 1: Failing tests:**
  - `clean('<div>When someone is {{c1::afraid::adj}}, they&nbsp;feel fear.</div> [sound:a.mp3]') == 'When someone is afraid, they feel fear.'`
  - `clean(split_part('A {{c1::x}} → B', '→', 'after')) == 'B'`; `clean(split_part('A &rarr; B', '→', 'before')) == 'A'`; no separator → `None`.
  - `cloze_text('<div>To {{c1::agree}} is…') == 'agree'`; none → `None`.
  - `find_word`: (`We arrived at noon.`, `arrive`) → `arrived`; (`She is studying.`, `study`) → `studying`; (`He studies.`, `study`) → `studies`; (`It stopped.`, `stop`) → `stopped`; (`Arrive early.`, `arrive`) → `Arrive`; (`She looked after him.`, `look after`) → `looked after`; (`He went home.`, `go`) → `None`; (`a cargo ship`, `car`) → `None`.
  - `sound_ref('[sound:4000B1_afraid.mp3]') == '4000B1_afraid.mp3'`; `image_ref("<img src='a.jpg'>") == 'a.jpg'`.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** `pnpm pipeline:test` → pass.
- [ ] **Step 5: Commit** "Clean card text and find the word to blank".

---

### Task 8: Build command

**Files:**

- Create: `pipeline/src/margin_pipeline/build.py`, `pipeline/src/margin_pipeline/cli.py`
- Modify: `pipeline/pyproject.toml` (dependency `jsonschema>=4`; script `margin-course = "margin_pipeline.cli:main"`), root `package.json` (`course:build: cd pipeline && uv run margin-course build`)
- Test: `pipeline/tests/test_build.py`

**Interfaces:**

- Consumes: Tasks 6–7; JSON Schema at `<repo>/apps/web/src/lib/courses/course.schema.json` (Task 1).
- Produces: `build_course(config: CourseConfig, out_root: Path, schema_path: Path) -> BuildResult(cards: int, left_out: list[tuple[str, str]] (guid, reason), media: int, warnings: list[str])`, raising `BuildError` if zero cards pass. `main(argv)`: `build <id>` → `load_config(root/'courses'/f'{id}.toml', root)`, build into `root/'out'`, print summary, exit 1 on `ConfigError`/`PackageError`/`BuildError` with the message.

Per note: for each mapped part, take the raw field (or its `split_part`); `cloze_text` of that raw part feeds `exampleWord`/`meaningWord` first, else `find_word` on the cleaned text; media parts via `sound_ref`/`image_ref`, copied as `sha256.ext`; a missing media file → `null` + warning. Left-out reasons: `missing word`, `missing meaning`, `missing example`, `word not found in example`. Order: numeric `order` field ascending (non-numeric last, by note id, with a warning), else note id. Output dir is deleted and rewritten; `report.txt` lists left-out cards (`guid<TAB>word<TAB>reason`) and warnings; `course.json` (UTF-8, `ensure_ascii=False`, 2-space indent) is validated with `jsonschema` before the function returns.

- [ ] **Step 1: Failing tests** (made-up deck via `make_apkg`, fields mirroring the 4000 deck: `№, Keyword, Short Vietnamese, Keyword_Sound, Image, Transcription, Explanation, Meaning_Sound, Example_Sound`): 3 good notes + 1 whose example lacks the word + 1 with no `→` → `cards == 3`, two left-out reasons as above; card order follows `№` not insertion order; `exampleWord` from the cloze in the after-part even when the meaning has its own cloze; `meaningWord` set from the before-part cloze; media files exist under `media/` with SHA-256 names and the same file used twice is stored once; a sound reference to a missing file → `null` + warning; `course.json` validates against the real schema file; config `test_only`/`license` copied; rebuilding replaces stale files; all notes failing → `BuildError`. CLI: `main(['build', 'nope'])` → exit 1 with a message.
- [ ] **Step 2: Run** → FAIL. **Step 3: Implement.** **Step 4: Run** `pnpm pipeline:test` → pass; `pnpm check` → pass.
- [ ] **Step 5: Commit** "Build course folders from Anki decks".

---

### Task 9: End to end, docs, Cloudflare

**Files:**

- Create: `pipeline/courses/essential-words-1.toml` (the spec's config example; deck `decks/4000-essential-1.apkg`; `test_only = true`)
- Modify: `AGENTS.md`, `apps/web/AGENTS.md`, `pipeline/AGENTS.md`, `README.md`; later `apps/web/wrangler.jsonc` (real `database_id`)

- [ ] **Step 1: Local end to end with the real deck.** Copy `/Users/cuong/Project/duoread/pipeline/out/spike/anki/deck.apkg` to `pipeline/decks/4000-essential-1.apkg` (gitignored; confirm `git status` doesn't show it). `pnpm course:build essential-words-1` → prints a summary; read `report.txt` and note counts and the most common left-out reasons. `pnpm db:migrate && pnpm course:import pipeline/out/essential-words-1` → summary with added = card count. Run it again → all unchanged, 0 uploaded. Start `pnpm dev`, fetch one `wordAudio` file at `http://localhost:3001/media/<file>` → 200 `audio/mpeg`; stop the server.
- [ ] **Step 2: Docs.** Root `AGENTS.md` commands table gets `course:build`, `course:import`, `db:migrate`, `db:migrate:remote`; "Where code goes" points at the new folders. `apps/web/AGENTS.md`: bindings, `worker-configuration.d.ts` (regenerate with `cf-typegen`), Drizzle + migrations workflow (`db:generate` then `db:migrate`), `/media/` route, `createTestEnv` for D1/R2 tests. `pipeline/AGENTS.md`: config format, build command, modules, `report.txt`. Run `pnpm format && pnpm check && pnpm test && pnpm typecheck && pnpm lint && pnpm pipeline:test` → all pass. `git ls-files | grep -E '\.(apkg|mp3|jpg)$|pipeline/out'` → empty.
- [ ] **Step 3: Commit** "Document course build and import".
- [ ] **Step 4: STOP and ask the user** to run, once: `! cd apps/web && npx wrangler login`, `npx wrangler d1 create margin`, `npx wrangler r2 bucket create margin-media`, and paste the database ID. Put it in `wrangler.jsonc`, then (with the user's go-ahead) `pnpm db:migrate:remote` and `pnpm course:import pipeline/out/essential-words-1 --remote` (the command asks for `y`). Commit "Connect to Cloudflare D1".
