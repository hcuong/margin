# pipeline

Python tools that build Margin courses from source decks (`margin-pipeline`,
module `margin_pipeline`). Read the root `AGENTS.md` first.

This is a **uv** project, not a pnpm package. Python 3.12.

```
cd pipeline
uv sync           # install
uv run pytest     # tests (or `pnpm pipeline:test` from the root)
```

## What it will do

Nothing yet. The planned job (see the classroom-cards spec):

1. Read an Anki `.apkg` plus a small per-deck config that maps Anki fields to
   card parts (word, meaning, example, translation, IPA, audio, image).
2. Clean and check every card, then write `out/<course>/course.json` + media.

Publishing a built course to D1/R2 is **not** done here. A TypeScript script in
`apps/web` does it, because `apps/web` owns the database and the `course.json`
schema. The pipeline validates its output against the JSON Schema file that
`apps/web` exports.

## Rules

- `decks/` (source decks) and `out/` (built courses) are gitignored. Never commit
  deck content, audio or images; most decks are copyrighted.
- Code in `src/margin_pipeline/`, tests in `tests/`.
