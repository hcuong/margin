# Margin: fresh monorepo skeleton

Status: done · 2026-12-15

## Why

`duoread` was a spike. The real product (first: classroom cards, see
`2026-12-14-classroom-cards-design.md`) starts in a new, clean repo. It is a
monorepo so that later apps (mobile, apps for teachers/students/centers, maybe
an ERP or other products) have a place to live and can share code, most likely
auth first. A clean repo also means no copyrighted spike content (epubs, the
4000-words deck, book audio) in its history.

Keep it very simple now. Shared packages are made only when a second app
actually needs the code.

## Goals

- New git repo at `/Users/cuong/Project/margin`, pnpm workspaces.
- `apps/web`: fresh TanStack Start app on Cloudflare Workers, Tailwind v4, one
  placeholder home page, Vitest with one passing test.
- `packages/`: listed in the workspace, empty for now.
- `pipeline/`: empty uv (Python) project with one passing pytest; not a pnpm
  package. Decks and `pipeline/out/` gitignored.
- Root scripts that run across the workspace: `dev`, `build`, `test`, `lint`,
  `format`, `check`, `typecheck`, plus `pipeline:test`.
- Shared settings at the root: `tsconfig.base.json`, ESLint, Prettier,
  `.gitignore`.
- `AGENTS.md` (the real content) and `CLAUDE.md` (one line: `@AGENTS.md`) at the
  root, in `apps/web` and in `pipeline/`.

## Non-goals

- Any feature: auth, D1/R2, courses, scheduler, screens.
- Shared packages (`core`, `auth`, `db`, `ui`) before a second app needs them.
- Mobile app or API placeholders, Turborepo, CI, deploy.
- Copying code from the spike.

## Anti-goals

- Any copyrighted deck/book content in the repo, ever.
- Splitting into several repos before there's a real need.
- Packages made "for later" that nothing uses.

## Approaches

1. **pnpm workspaces only** _(chosen)_. Nothing new to learn; add Turborepo later
   if builds get slow with 2+ apps.
2. pnpm + Turborepo now. Caching and task ordering, but no payoff with one app.
3. Nx. Heavy, generator-driven. Dropped.

A `packages/core` for scheduler/grading/session rules was considered and
dropped: only one app uses them, and an online mobile app wouldn't need them
either.

## Layout

```
margin/
├── AGENTS.md  CLAUDE.md
├── package.json          # workspace scripts (pnpm -r …)
├── pnpm-workspace.yaml   # apps/*, packages/*
├── tsconfig.base.json  eslint.config.js  prettier.config.js  .gitignore
├── apps/web/             # TanStack Start + Workers; AGENTS.md, CLAUDE.md
├── packages/             # empty until a second app needs shared code
├── pipeline/             # uv project; AGENTS.md, CLAUDE.md
└── docs/superpowers/specs/ # this doc + classroom-cards spec
```

## Where future code goes (guidance for AGENTS.md)

- Learning logic (scheduler, grading, session rules, streaks) →
  `apps/web/src/lib/learning/`, plain functions, no Workers/React imports.
- Auth → its own folder (`apps/web/src/lib/auth/`), so it's the first thing that
  can move to `packages/auth` when another product needs it.
- Database → in `apps/web` until a second app uses it, then `packages/db`.
- Courses: Python builds `pipeline/out/<course>/` (`course.json` + media); a TS
  publish script in `apps/web` loads it into D1/R2. `apps/web` owns the
  `course.json` schema and exports a JSON Schema file the pipeline validates
  against.

## Calls made (correct me)

- Package names `@margin/web`; future packages `@margin/*`; Worker name
  `margin-web`; Python project `margin-pipeline`.
- Same tool versions as the spike (TanStack Start, Vite 8, TS 6, Vitest,
  wrangler 4, Tailwind 4; Python 3.12 via uv), freshly installed.
- Root `AGENTS.md` covers: what Margin is, the product rules (simple, one idea
  first; no copyrighted content), layout, commands, conventions, where future
  code goes, where specs live. Per-folder `AGENTS.md` covers only what's
  specific to it.
- The two specs (this one and classroom cards) are copied into
  `margin/docs/superpowers/specs/` as part of the first commit.
- Initial commit on `main`, local only; no remote pushed.
