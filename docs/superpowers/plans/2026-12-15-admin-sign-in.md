# Admin Sign-in and Course Browser Implementation Plan

**Goal:** Email + password sign-in (Better Auth, admins only for now), accounts
made by scripts, and a read-only `/admin` area to browse imported courses and
preview cards. Local only.

**Spec:** `docs/superpowers/specs/2026-12-15-admin-sign-in-design.md`

**Tech:** better-auth 1.7 (`emailAndPassword`, `admin` plugin, Drizzle adapter,
`sqlite` provider, `usePlural`), drizzle-orm 0.45 on D1, TanStack Start server
functions (`getRequest()` for headers), `better-auth/react` client for sign in
and out, Vitest with `createTestEnv()`.

## Global constraints

- Auth code lives in `apps/web/src/lib/auth/` and imports nothing from
  courses, media or components.
- Better Auth tables are plural, snake_case columns: `users`, `sessions`,
  `accounts`, `verifications`, `rate_limits` (Drizzle keys `users`,
  `sessions`, `accounts`, `verifications`, `rateLimits`). Generated once from
  Better Auth's own generator (sqlite), kept by hand.
- Roles: `admin | teacher | student`; default `student`; only `admin` passes
  `requireAdmin`. The `admin` plugin is given those three roles
  (`admin` → `adminAc`, others → `userAc`).
- Sign-up is disabled. Accounts come from `pnpm user:create`.
- The D1 adapter runs without transactions (D1 has none; default `false`).
- Rate limit storage is `database`, enabled in dev too.
- Secrets: `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` in `apps/web/.dev.vars`
  (gitignored); `apps/web/.dev.vars.example` committed. Tests use a fixed test
  secret.
- Nothing remote is run. `--remote` is parsed and tested only.
- Every admin server function checks `requireAdmin` itself; route guards are
  for redirects only.
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Tasks

### 1. The look

- Add `@fontsource-variable/literata`, `@fontsource/be-vietnam-pro` (OFL).
- `src/styles.css`: the spike's theme tokens (paper, sheet, ink, ink-soft,
  rule, tim, tim-soft, flag; light and dark), `font-book`, `font-ui`, body
  defaults, focus ring. Home page keeps working.
- Commit "Add the reader look".

### 2. Auth tables

- `src/lib/db/schema.ts`: add the five tables. `pnpm db:generate` → new
  migration. Test (`schema.test.ts`): migrated test DB has the tables.
- Commit "Add auth tables".

### 3. Auth library

Files in `src/lib/auth/`:

- `roles.ts`: `ROLES`, `type Role`, `isRole`.
- `server.ts`: `createAuth({ db: D1Database, secret, baseURL })` → Better Auth
  instance; `type Auth`.
- `access.ts`: `requireAdmin(auth, headers)` →
  `{ ok: true, user } | { ok: false, reason: 'signed-out' | 'not-admin' }`.
- `users.ts`: `createUser(auth, { email, name, password, role })` (via
  `auth.api.createUser`, no headers) and `setPassword(auth, email, password)`
  (hash with the context's hasher, update the credential account, revoke the
  user's sessions). Both throw readable errors (exists / not found / too short).

Tests first (`createTestEnv()`): create then sign in with
`auth.api.signInEmail` (right and wrong password); duplicate email fails;
sign-up endpoint refuses; `requireAdmin` for no cookie, a student, an admin;
`setPassword` lets the new password in, the old one out, and ends sessions.
Commit "Add auth library".

### 4. User scripts

- `src/lib/auth/cli.ts`: `parseUserCreateArgs`, `parseUserPasswordArgs`
  (`<email> [--admin] [--remote] [--yes]`, `<email> [--remote] [--yes]`),
  tested.
- `scripts/user-create.ts`, `scripts/user-password.ts`: like
  `course-import.ts` (getPlatformProxy, `--remote` asks `y`), ask name /
  password with hidden input twice, read `BETTER_AUTH_SECRET` from
  `.dev.vars`. Check the auth tables exist first.
- `package.json` scripts `user:create`, `user:password`; root `package.json`
  passes them through like `course:import`.
- Commit "Add user scripts".

### 5. Wiring auth into the app

- `src/lib/auth/worker.ts`: the app's auth instance from `cloudflare:workers`
  `env`.
- `src/routes/api/auth/$.ts`: GET/POST → `auth.handler(request)`.
- `src/lib/auth/client.ts`: `createAuthClient()` (`better-auth/react`).
- `src/lib/auth/functions.ts`: server functions `getViewer()` (email + role or
  null) using `getRequest().headers`.
- `pnpm cf-typegen` for the secret types.
- Commit "Serve auth routes".

### 6. Course browse queries

`src/lib/courses/browse.ts`, tested against `createTestEnv()`:

- `listCourses(db)`: courses newest import first, with visible and hidden card
  counts.
- `listCards(db, { courseId, q, page, showHidden })`: 100 per page in
  `position` order, case-insensitive substring search on `word`, total count.
- `getCardWithNeighbours(db, { courseId, cardId, showHidden })`: the card plus
  prev/next ids in position order (hidden excluded unless `showHidden`, but the
  card itself is returned even if hidden).
- `getCourse(db, id)`.
- Commit "Add course browse queries".

### 7. Card views

- `src/lib/learning/cloze.ts`: `splitAt(text, part)` → `[before, part, after]`
  or `null`; tested.
- `src/components/cards/`: `OpenCard`, `ClozeFront`, `ClozeBack`, a small
  audio play button. Props are the card's fields; media URLs via
  `/media/<file>`. Front blanks `exampleWord` in the example and `meaningWord`
  in the meaning. Render tests for a full card and a minimal card.
- Commit "Add card views".

### 8. Admin pages

- Server functions in `src/lib/admin/functions.ts` (each calls
  `requireAdmin`, throws a redirect for signed-out, returns `forbidden` for
  not-admin): `adminCourses`, `adminCourse`, `adminCards`, `adminCard`.
- Routes: `/login`, `/admin` (layout: header, guard), `/admin/` (courses),
  `/admin/courses/$courseId` (search params `q`, `page`, `hidden`),
  `/admin/courses/$courseId/cards/$cardId` (search param `hidden`).
- Components in `src/components/admin/` and `src/components/LoginForm.tsx`;
  tests for the login form (messages, local-only redirect via
  `safeRedirect()` in `src/lib/auth/redirect.ts`, tested) and the list views.
- Commit "Add admin course browser".

### 9. Docs and a real run

- `.dev.vars.example`; `apps/web/AGENTS.md` (auth, secrets, scripts); root
  `AGENTS.md` command table.
- By hand: `pnpm db:migrate`, `pnpm user:create … --admin`, import a course,
  `pnpm dev`, sign in, browse, play audio, try a student account and signed
  out.
- `pnpm test && pnpm typecheck && pnpm lint && pnpm check`.
- Commit "Document admin sign-in".
