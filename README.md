# Margin

A daily vocabulary habit for students, followed by their teachers. The first
product is classroom cards: spaced-repetition cloze cards in classes run by
teachers.

## Setup

Needs Node 22+, pnpm 9, and [uv](https://docs.astral.sh/uv/) for the pipeline.

```
pnpm install
uv sync --project pipeline
cp apps/web/.dev.vars.example apps/web/.dev.vars   # then fill in the secret
pnpm db:migrate
pnpm dev          # http://localhost:3001
```

To sign in to the admin area (http://localhost:3001/admin), make an account:

```
pnpm user:create you@example.com --admin
```

To try a course locally (needs a deck you may use, in `pipeline/decks/`):

```
pnpm course:build <id>
pnpm course:import pipeline/out/<id>
```

See `AGENTS.md` for the layout, commands and conventions.
