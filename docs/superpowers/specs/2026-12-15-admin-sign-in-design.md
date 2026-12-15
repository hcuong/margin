# Admin sign-in and course browser

Status: for approval · 2026-12-15 · local only

Part of `2026-12-14-classroom-cards-design.md` (roles, admin screens). Follows
`2026-12-15-course-import-design.md`, which put courses and cards in D1 and
media in R2. This spec adds the app's first sign-in, for admins only, and
read-only screens to look at imported courses.

## Why

1. **Check imports by eye.** Today an imported course can only be checked with
   SQL. An admin should be able to open a course and see each card the way a
   student will: text, audio, image, the blanked example.
2. **Put sign-in and roles in place first.** Every later feature (classes,
   study progress, the teacher view) hangs off a signed-in user. Admin is the
   smallest start: one role, accounts made from the terminal, no sign-up, and
   no need yet to decide how students get accounts (open question 1 of the
   classroom-cards spec).
3. **Build the card views once.** The preview's open card and cloze views are
   the components the study screen will reuse.

## Goals

1. **Sign-in with email and password** through Better Auth, on our D1 database.
   The email address is the sign-in name.
2. **Users have a role** (`admin`, `teacher`, `student`); only `admin` is used
   now.
3. **Accounts are made from the terminal**: create a user (optionally admin) and
   reset a password, against local D1 or Cloudflare.
4. **An `/admin` area only admins can open**, with:
   - a courses list,
   - a course's cards (search, paging, show hidden),
   - a card page showing the three views a student meets, with working audio and
     images.

## Non-goals

- Sign-up pages, "Forgot password?", email verification, any email sending.
  Email reset comes later, once email sending (likely Cloudflare Email Sending
  on our domain) is set up.
- Google sign-in, magic links, usernames that aren't email addresses.
- A Users screen, changing roles in the app, teachers, classes, anything
  students see.
- Editing cards or courses, hiding cards from the app. Fixes go in the deck or
  the course's `.toml` and are re-imported (re-import would overwrite in-app
  edits).
- Checking typed answers on the preview (grading belongs to the study spec).
- Changing the home page.
- Going live. This round runs locally only: no real D1/R2, no Worker secrets
  set, no deploy. The scripts' `--remote` option is built and its argument
  handling tested, but it isn't run against Cloudflare until a later deploy
  step, which will also settle the live address (`BETTER_AUTH_URL`, trusted
  origins).

## Anti-goals

- **Anyone who isn't an admin seeing admin pages or their data.** The check
  happens on the server for every admin page load and server function, not
  only in the browser.
- **Writing sign-in security ourselves.** Password hashing, sessions, cookies,
  CSRF and sign-in rate limits come from Better Auth.
- **Becoming Anki.** The admin area shows courses; it is not a deck editor.

## Approaches considered

1. **Better Auth, email and password, with its `admin` plugin** _(chosen)_. The
   spec already proposed Better Auth because sign-in is the code most likely to
   be shared with future apps. The `admin` plugin adds `role` to users plus
   server APIs to create users, list them and set roles, which the later Users
   screen needs and the scripts can use now.
2. **Our own small sign-in** (users table, PBKDF2 hashes, session cookie). No
   new dependency, but every security detail becomes ours. Rejected.
3. **Cloudflare Access in front of `/admin`.** No sign-in code, but no users or
   roles in the app; teachers and students would need a real sign-in later
   anyway. Rejected as throwaway.

## Decisions made

- **Better Auth** with `emailAndPassword` (sign-up disabled) and the `admin`
  plugin, Drizzle adapter on the `DB` binding (SQLite provider).
- **Sign-in name is the email address.** Better Auth requires `name` too; the
  create script asks for it.
- **Accounts come from scripts only.** No sign-up endpoint is reachable.
- **Password reset is a script** until email sending exists.
- **The admin area is read-only.**
- **Look:** the duoread spike's look (paper, ink, the purple "tím" accent,
  Literata for card text, Be Vietnam Pro for the UI), brought into
  `src/styles.css`. Nothing else is copied from the spike.

## How it works

### Auth (`apps/web/src/lib/auth/`)

Self-contained, per the root `AGENTS.md` (the likely first shared package).

- **Config:** one function that builds the Better Auth instance from a D1
  binding and the secret, so the Worker, the scripts and tests share it.
  `emailAndPassword: { enabled: true, disableSignUp: true }`, `admin()` plugin
  with `defaultRole: 'student'` and `adminRoles: ['admin']`.
- **Roles:** `admin | teacher | student`, defined once and exported. The
  `admin` plugin stores the role as text on `user`.
- **Tables:** Better Auth's `user`, `session`, `account`, `verification` (plus
  the `admin` plugin's columns) are written into `src/lib/db/schema.ts` as
  Drizzle tables, generated with the Better Auth CLI and kept by hand after
  that. `pnpm db:generate` makes the migration as usual.
- **Handler:** `src/routes/api/auth/$.ts` passes `GET`/`POST` to Better Auth
  (`basePath` `/api/auth`).
- **Secret:** `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL`
  (`http://localhost:3001`) in `apps/web/.dev.vars` locally (gitignored); a
  `.dev.vars.example` is committed. On Cloudflare they become Worker secrets at
  the later deploy step.
- **Rate limits:** Better Auth's sign-in rate limit, stored in the database
  (in-memory limits don't hold across Worker isolates). Enabled in local dev
  too, so it is exercised.
- **Password hashing:** Better Auth's default (scrypt). The Workers Paid plan
  (already assumed by the course-import spec) gives enough CPU time.
- **Helpers:** `getSession(request)` and `requireAdmin(request)`; the latter
  returns the user or a reason (`signed-out` / `not-admin`) so callers can
  redirect or answer 403.

### Scripts

Same shape as `course:import`: Node scripts using wrangler's
`getPlatformProxy`, local by default, `--remote` targets Cloudflare and asks
for `y` unless `--yes`. Both call the same Better Auth instance (and so the
same hashing) as the Worker.

| Command                                                 | What it does                                                                     |
| ------------------------------------------------------- | -------------------------------------------------------------------------------- |
| `pnpm user:create <email> [--admin] [--remote] [--yes]` | Asks for name and password (hidden, twice), creates the user. Fails if exists.   |
| `pnpm user:password <email> [--remote] [--yes]`         | Asks for a new password (hidden, twice), sets it, signs the user out everywhere. |

Without `--admin` the role is `student`. Minimum password length is Better
Auth's default (8).

### Pages

All under the root layout. `/admin/*` pages load through server functions that
call `requireAdmin`; signed out → redirect to `/login?redirect=<path>`; signed
in but not admin → a plain "You don't have access" page with Sign out.

**`/login`**: email, password, Sign in. Wrong details → "Email or password is
wrong." (never which one). Rate-limited → "Too many tries, wait a minute."
Success → the `redirect` path if it is a local path, else `/admin`. Already
signed in → straight to `/admin`.

**Admin header** (every `/admin` page): Margin · Courses, and on the right the
user's email and Sign out (→ `/login`).

**`/admin` — courses**: every course, newest import first:

```
Courses
 4000 Essential English Words   en→vi   3,612 cards (14 hidden)
   test only · license: personal use · imported 15 Dec 2026
```

Title (links to the course), language → translation language, visible card
count, hidden count if any, a "test only" badge, license, import date.
Empty state: "No courses yet. Import one with `pnpm course:import`."

**`/admin/courses/$courseId` — cards**:

```
← Courses   [search word…]   [ ] show hidden
  #   Word      Meaning                      🔊 🖼
  1   afraid    If you are afraid, you…      ● ●
  2   agree     To agree is to have the…     ● ○
  … 100 per page, ‹ 1 2 3 … ›
```

In deck order (`position`). Search matches the word (case-insensitive,
substring). Hidden cards are left out unless "show hidden" is on, then shown
with a "hidden" badge. Search, page and show-hidden live in the URL's search
params so a view can be linked and Back works. Meaning is cut to one line.
The 🔊 column means the card has any audio. Unknown course → 404 page.

**`/admin/courses/$courseId/cards/$cardId` — card**:

```
← 4000 Essential English Words           ‹ prev  next ›
 [ Open card ]   [ Cloze front ]   [ Cloze back ]
 #12 · id 1a2b3c… · hidden
```

The three views a student meets, side by side on wide screens and stacked on
narrow ones:

- **Open card** (first meeting): word, IPA, ▶ word audio, meaning, example
  with the word marked (▶ example audio), translation, image. (`meaningAudio`
  isn't played: the course-import spec keeps it for later card types.)
- **Cloze front**: meaning with `meaningWord` blanked (when set), example with
  `exampleWord` blanked, translation, first letter as a hint, a disabled text
  box. (No checking.) Blanking both is what keeps the front from giving the
  answer away; in the 4000 deck the word sits inside its own meaning.
- **Cloze back**: word, IPA, ▶ word audio, example with the word highlighted,
  ▶ example audio, image.

Prev/next follow deck order among visible cards (including hidden ones when
reached with show-hidden on). Missing parts are simply left out. Media comes
from `/media/<file>`. The three views are components in
`src/components/cards/` taking a card's fields as props, with no admin or
database code, so the study screen can reuse them.

### Data access

Read queries live in `src/lib/db/` (or `src/lib/courses/`) as plain functions
taking a D1 binding: list courses with counts, page cards with search, get one
card with prev/next. Tested against `createTestEnv()`.

## Testing

- Auth: with `createTestEnv()`, create a user through the same code the script
  uses; sign in with right and wrong passwords; `requireAdmin` for no session,
  a student, an admin; sign-up endpoint refuses.
- Script argument parsing as pure functions (like `parseImportArgs`).
- Queries: counts with hidden cards, search, paging, prev/next at both ends.
- Card views: render tests for full and minimal cards (only required fields).
- Login form: error messages, redirect target only if local.
- By hand: create an admin locally, import a course, sign in, browse, play
  audio; a non-admin sees "no access"; signed out is redirected.

## Left to the builder

- How the Worker gets the Better Auth instance (per request from the `DB`
  binding, or via `cloudflare:workers` `env`).
- Exact Drizzle column definitions for the Better Auth tables.
- Layout details within the look above.
- Whether data loads through `createServerFn` or route loaders calling them.

## Open questions

None blocking.
