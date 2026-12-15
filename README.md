# Margin

A daily vocabulary habit for students, followed by their teachers. The first
product is classroom cards: spaced-repetition cloze cards in classes run by
teachers.

## Setup

Needs Node 22+, pnpm 9, and [uv](https://docs.astral.sh/uv/) for the pipeline.

```
pnpm install
uv sync --project pipeline
pnpm dev          # http://localhost:3001
```

To try a course locally (needs a deck you may use, in `pipeline/decks/`):

```
pnpm course:build <id>
pnpm db:migrate
pnpm course:import pipeline/out/<id>
```

See `AGENTS.md` for the layout, commands and conventions.
