# apps/web

The Margin web app (`@margin/web`): one Cloudflare Worker that serves the pages,
runs the server code, and serves course media. Read the root `AGENTS.md` first.

## Stack

- TanStack Start + TanStack Router (file-based routes in `src/routes/`), React 19.
- Runs on Cloudflare Workers through `@cloudflare/vite-plugin`; Worker config in
  `wrangler.jsonc` (name `margin-web`).
- Tailwind CSS 4 (`src/styles.css`).
- Vitest + jsdom + Testing Library.
- Drizzle ORM on D1 (`src/lib/db/schema.ts`).

## Cloudflare bindings

Declared in `wrangler.jsonc`:

- `DB`: D1 database `margin` (migrations in `migrations/`).
- `MEDIA`: R2 bucket `margin-media`. A media file's key is `media/<file>`, where
  `<file>` is `<sha256>.<ext>`.

`worker-configuration.d.ts` is generated from `wrangler.jsonc` and `.dev.vars`;
after changing bindings or secrets run `pnpm cf-typegen` and commit the result.
Never run Prettier on it by path: wrangler keeps the file's runtime-types part
as it is, so a reformat sticks and shows up as a 30,000-line diff.

While the real D1 database does not exist yet, `database_id` in
`wrangler.jsonc` is a placeholder; local dev and tests don't need the real one. Local D1 state is keyed by `database_id`,
so after you replace the placeholder with the real ID, `pnpm dev` and local
imports see a new, empty local database: re-run `pnpm db:migrate` and re-import
local courses (`pnpm course:import pipeline/out/<id>`).

## Database and migrations

1. Edit `src/lib/db/schema.ts`.
2. `pnpm db:generate` writes a new SQL file in `migrations/` (commit it).
3. `pnpm db:migrate` applies migrations to the local database (the same
   `.wrangler/state` that `pnpm dev` uses). `pnpm db:migrate:remote` applies them
   to Cloudflare; only run it deliberately.

Never edit an applied migration; add a new one.

## Sign-in and admin

- Better Auth (`src/lib/auth/`): email and password, sign-up off, the `admin`
  plugin with roles `admin | teacher | student` (default `student`), sign-in
  rate limits stored in D1 (`rate_limits`). `createAuth()` in `server.ts` is
  shared by the Worker (`worker.ts`), the scripts and the tests. Its tables are
  in `src/lib/auth/schema.ts`, re-exported from `src/lib/db/schema.ts` so
  drizzle-kit sees them; keep Better Auth's field names.
- `/api/auth/*` (`src/routes/api/auth/$.ts`) is Better Auth's handler. The
  browser signs in and out through `src/lib/auth/client.ts`.
- Accounts come only from `pnpm user:create <email> [--admin]`; passwords are
  reset with `pnpm user:password <email>`. Both are local unless `--remote`
  (asks for `y` unless `--yes`). No email is ever sent yet.
- Secrets: `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` in `.dev.vars`
  (gitignored; copy `.dev.vars.example`). On Cloudflare they will be Worker
  secrets.
- `/admin` (`src/routes/admin.tsx`) sends signed-out visitors to
  `/login?redirect=…` and non-admins to `/no-access`. That guard only decides
  where people go: every admin server function (`src/lib/admin/functions.ts`)
  calls `requireAdmin` itself. Keep it that way for new ones.
- Card views (`src/components/cards/`) are display only, shared by the admin
  preview and the study screen.

## Study

- `/study/$courseId` (`src/routes/study.$courseId.tsx`) is Today → session →
  summary. It renders in the browser only (`ssr: false`) because days depend
  on the browser's time zone, which every study call sends.
- Learning logic is pure, in `src/lib/learning/`: grading (`grade.ts`), days
  starting at 4 a.m. local (`days.ts`), FSRS-6 via ts-fsrs with whole-day
  intervals only (`scheduler.ts`), the session queue with same-session
  repeats and the 100-review cap (`session.ts`).
- `src/lib/study/`: queries (`queries.ts`), server functions
  (`functions.ts`, each checks sign-in and `canStudy` itself) and
  `canStudy` (`access.ts`, admins only until classes exist).
- Tables: `card_states` (one FSRS state per user and card) and `reviews` (one
  row per answer, never updated, with the student's local `day`). The server
  grades every answer; the browser's grade is only for display.
- The browser saves answers in the background (`src/components/study/saver.ts`)
  with ids it makes, so a retried save is stored once. React mounts twice in
  dev: anything opened in an effect must survive close-then-open.

## Courses and media

- `src/lib/courses/format.ts` defines the `course.json` format (zod).
  `pnpm course:schema` regenerates the committed `src/lib/courses/course.schema.json`
  that the Python pipeline validates against; run it whenever `format.ts` changes.
- `pnpm course:import <folder>` (`scripts/course-import.ts`, logic in
  `src/lib/courses/`) upserts the course and cards into D1 and uploads new media
  to R2. It writes locally by default; `--remote` targets Cloudflare and asks for
  `y` unless `--yes`. Removed cards are hidden, never deleted. Paths are resolved
  from where `pnpm` was run.
- `/media/<file>` (`src/routes/media.$file.ts`, logic in `src/lib/media/`) serves
  R2 objects with `Cache-Control: public, max-age=31536000, immutable`.

## Notes

- Import alias: `#/…` → `src/…` (e.g. `import { Home } from '#/components/Home'`).
- `src/routeTree.gen.ts` is generated by the router plugin on `dev`/`build`.
  It's committed; don't edit it by hand.
- `vitest.config.ts` is kept separate from `vite.config.ts` so tests skip the
  Cloudflare and Start plugins.
- Route files export only `Route`; put components in `src/components/` so they
  can be tested and the router's code splitting stays clean.
- Dev runs on port 3001 with `--strictPort` (3000 is often taken by other local
  apps); it fails instead of silently moving to another port.
- Components that use router links are tested with `renderWithRouter()` from
  `src/lib/testing/router.tsx`.
- Tests that need D1 or R2 use `createTestEnv()` from
  `src/lib/testing/cf-env.ts`: a throwaway in-memory D1 (migrations applied) and
  R2 bucket. Call the returned `dispose()` when done.
- Testing Library cleanup needs `globals: true` in `vitest.config.ts` (already set).
- `wrangler.jsonc` `compatibility_date` must not be newer than the installed
  Workers runtime supports (dev fails with `ERR_FUTURE_COMPATIBILITY_DATE`).

## Scripts (run here, or from the root via `pnpm --filter @margin/web <script>`)

| Script              | What it does                           |
| ------------------- | -------------------------------------- |
| `dev`               | Dev server on port 3001                |
| `build`             | Production build into `dist/`          |
| `preview`           | Preview the production build           |
| `test`              | Vitest                                 |
| `typecheck`         | `tsc --noEmit`                         |
| `lint`              | ESLint (shared root config)            |
| `deploy`            | Build and `wrangler deploy`            |
| `course:import`     | Import a built course into D1/R2       |
| `course:schema`     | Regenerate `course.schema.json`        |
| `user:create`       | Make an account (`--admin` for admin)  |
| `user:password`     | Set a user's password                  |
| `db:generate`       | New Drizzle migration from the schema  |
| `db:migrate`        | Apply migrations locally               |
| `db:migrate:remote` | Apply migrations to Cloudflare         |
| `cf-typegen`        | Regenerate `worker-configuration.d.ts` |
