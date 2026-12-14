# Margin

Margin helps students build a daily vocabulary habit, and lets their teachers
see who is actually doing it. The first product is **classroom cards**: Anki-style
cloze cards on a spaced schedule, in classes run by teachers. See
`docs/superpowers/specs/2026-12-14-classroom-cards-design.md`.

`duoread` (a sibling repo) was the throwaway spike for these ideas. Nothing is
copied from it; it stays as a reference only.

## Product rules

- **One simple idea first.** Build the smallest version of a feature that works,
  and defer extras. Ask before adding new activity types or options.
- **No copyrighted content in this repo, ever.** No decks, books or audio we
  don't have rights to. Each course needs a deck the school owns or may use.
  Source decks live in `pipeline/decks/` and built courses in `pipeline/out/`;
  both are gitignored, as are `*.apkg` and `*.epub`.

## Layout

```
margin/
├── apps/web/               # the web app: TanStack Start on Cloudflare Workers
├── packages/               # shared packages, empty until a second app needs one
├── pipeline/               # Python (uv) tools that build courses from decks
└── docs/superpowers/       # specs/ (designs) and plans/ (implementation plans)
```

This is a pnpm workspace (`apps/*`, `packages/*`). `pipeline/` sits beside it
and is not a pnpm package.

## Commands

Run from the repo root:

| Command              | What it does                                 |
| -------------------- | -------------------------------------------- |
| `pnpm install`       | Install all JS dependencies                  |
| `pnpm dev`           | Start the web app at http://localhost:3001   |
| `pnpm build`         | Build every package                          |
| `pnpm test`          | Run every package's Vitest tests             |
| `pnpm typecheck`     | `tsc --noEmit` in every package              |
| `pnpm lint`          | ESLint in every package                      |
| `pnpm format`        | Prettier write, whole repo                   |
| `pnpm check`         | Prettier check, whole repo                   |
| `pnpm pipeline:test` | Run the pipeline's pytest suite (needs `uv`) |

Before calling work done: `pnpm test && pnpm typecheck && pnpm lint && pnpm check`
(plus `pnpm pipeline:test` if `pipeline/` changed).

## Where code goes

- **Learning logic** (scheduler, grading, session rules, streaks) →
  `apps/web/src/lib/learning/`. Plain functions with tests; no Workers, React or
  database imports, so it is easy to test and easy to move later.
- **Auth** → its own folder, `apps/web/src/lib/auth/`. It is the most likely
  thing to be shared with future products, so keep it self-contained.
- **Database** (D1 schema, queries) → in `apps/web` until a second app needs it,
  then `packages/db`.
- **Courses:** Python builds `pipeline/out/<course>/` (`course.json` + media). A
  TypeScript publish script in `apps/web` loads it into D1/R2. `apps/web` owns
  the `course.json` schema and exports a JSON Schema file that the pipeline
  validates against.
- **Shared packages** (`packages/*`, named `@margin/*`) are made only when a
  second app actually needs the code. Auth is the likely first one. No
  packages "for later".
- No Turborepo and no separate repos until there is a real need.

## Conventions

- TypeScript strict mode. Prettier: no semicolons, single quotes, trailing
  commas.
- Tests sit next to the code: `foo.ts` → `foo.test.ts`. Write the failing test
  first.
- Designs go in `docs/superpowers/specs/YYYY-MM-DD-<topic>-design.md`, plans in
  `docs/superpowers/plans/`.
- Each folder with its own tooling has its own `AGENTS.md` for what's specific
  to it. `CLAUDE.md` files only contain `@AGENTS.md`; edit `AGENTS.md`.
