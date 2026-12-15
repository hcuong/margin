# pipeline

Python tools that build Margin courses from source decks (`margin-pipeline`,
module `margin_pipeline`). Read the root `AGENTS.md` first.

This is a **uv** project, not a pnpm package. Python 3.12.

```
cd pipeline
uv sync           # install
uv run pytest     # tests (or `pnpm pipeline:test` from the root)
```

## Building a course

1. Put the source deck in `decks/` (gitignored) and write a config at
   `courses/<id>.toml` (committed; configs hold no deck content).
2. Build: `pnpm course:build <id>` from the root (or
   `uv run margin-course build <id>` here). It writes `out/<id>/` and replaces
   what was there, via a staging folder so a failed build leaves the old output.
3. Read `out/<id>/report.txt`, then load the result with `pnpm course:import`
   (see `apps/web/AGENTS.md`).

### Config (`courses/<id>.toml`)

Top level: `id` (lowercase letters, digits, `-`), `title`, `deck` (path relative
to `pipeline/`), `language`, `license`, optional `translation`, `test_only`
(default false), `note_type` (needed only if the deck has several), `order`
(numeric Anki field; default is note creation order).

`[fields]` maps card parts to Anki field names: `word` and `meaning` are
required; `example`, `translation`, `ipa`, `word_audio`, `meaning_audio`,
`example_audio`, `image` are optional. A mapping is a field name, or
`{ field = "Explanation", before = "→" }` / `{ ..., after = "→" }` to take the
text before or after the first occurrence of a separator. See
`courses/essential-words-1.toml` for a full example.

### Output (`out/<id>/`)

- `course.json`: format 1, validated against `apps/web`'s `course.schema.json`.
- `media/`: files named `<sha256>.<ext>`.
- `report.txt`: cards left out (with the reason) and warnings. A card is left out
  when `word`, `meaning` or `example` is empty or the word can't be found in the
  example. The build fails only if the config or deck is bad, or no card passes.

A card's id is the Anki note `guid`, so re-building and re-importing a changed
deck updates cards in place.

### Modules (`src/margin_pipeline/`)

| Module      | Job                                                      |
| ----------- | -------------------------------------------------------- |
| `config.py` | Load and validate the TOML config                        |
| `apkg.py`   | Read an `.apkg` (notes, field names, media)              |
| `text.py`   | Clean fields, split on separators, find the blanked word |
| `build.py`  | Pick notes, make cards, copy media, write out the course |
| `cli.py`    | The `margin-course` command                              |

Tests in `tests/` build small made-up decks (`apkg_factory.py`); never use a
real deck in tests.

## Rules

- `decks/` (source decks) and `out/` (built courses) are gitignored. Never commit
  deck content, audio or images; most decks are copyrighted.
- Code in `src/margin_pipeline/`, tests in `tests/`.
