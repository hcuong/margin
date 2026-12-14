# Margin Monorepo Skeleton Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A new, empty `margin` repo: pnpm workspace with one blank TanStack Start app on Workers, an empty Python pipeline project, and AGENTS.md/CLAUDE.md files.

**Architecture:** pnpm workspaces (`apps/*`, `packages/*`), no Turborepo. `apps/web` is the only JS package; `packages/` is empty. `pipeline/` is a uv project beside it, not a pnpm package. Shared TS/ESLint/Prettier settings at the root.

**Tech Stack:** pnpm 9.15, Node 24, TanStack Start 1.170 + Router 1.171, React 19, Vite 8, TypeScript 6, Tailwind 4, Vitest 5, wrangler 4 + `@cloudflare/vite-plugin`, Python 3.12 + uv + pytest.

**Spec:** `docs/superpowers/specs/2026-12-15-margin-monorepo-design.md`

## Global Constraints

- Repo at `/Users/cuong/Project/margin`, branch `main`, local only (no remote, no push).
- No feature code (auth, D1/R2, courses, scheduler, screens) and no shared packages.
- No code copied from the spike's product (`src/components`, `src/lib`, spike routes, pipeline scripts). Config files may mirror the spike's (`/Users/cuong/Project/duoread`: `vite.config.ts`, `vitest.config.ts`, `tsconfig.json`, `eslint.config.js`, `prettier.config.js`, `src/router.tsx`, `src/routes/__root.tsx`).
- No copyrighted deck/book/audio content, ever. No `.apkg`, `.epub`, `.mp3` files committed.
- Dependency versions: same ranges as `/Users/cuong/Project/duoread/package.json`, minus `idb`, `fake-indexeddb`, `zod`, and the two fontsource packages (not needed yet).
- Names: root `margin`; web `@margin/web`; Worker `margin-web`; Python `margin-pipeline` (module `margin_pipeline`).
- Prettier: `semi: false`, `singleQuote: true`, `trailingComma: "all"`.
- Every `CLAUDE.md` contains exactly one line: `@AGENTS.md`.
- Every commit message ends with a blank line then `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. Fresh clone + `pnpm install` must not stop or silently skip native build scripts (esbuild, lightningcss, workerd): set `pnpm.onlyBuiltDependencies` in the root `package.json`. Task 1 verifies with a clean reinstall.
2. Root scripts must work from the repo root, and the web scripts must also work from `apps/web`. Task 1 runs both.
3. `pnpm check` (Prettier) must pass on a clean repo, including docs, with `routeTree.gen.ts`, lockfiles, `.venv` ignored. Task 3 runs it last.
4. Nothing copyrighted or generated slips into git (`dist`, `.wrangler`, `.venv`, `pipeline/out`, decks). Task 3 checks `git ls-files`.
5. The page must actually render server-side on the Worker runtime, not just pass a unit test. Task 1 curls the dev server.

---

### Task 1: Workspace root + `apps/web`

**Files:**

- Create (root): `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `eslint.config.js`, `prettier.config.js`, `.prettierignore`, `.gitignore`, `packages/.gitkeep`
- Create (`apps/web/`): `package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `eslint.config.js`, `wrangler.jsonc`, `src/router.tsx`, `src/routes/__root.tsx`, `src/routes/index.tsx`, `src/components/Home.tsx`, `src/styles.css`
- Test: `apps/web/src/components/Home.test.tsx`

**Interfaces:**

- Produces: root scripts `dev`, `build`, `test`, `lint`, `typecheck`, `format`, `check` (Task 2 adds `pipeline:test`); `Home(): JSX.Element` in `apps/web/src/components/Home.tsx`.

- [ ] **Step 1: Init repo**

`mkdir /Users/cuong/Project/margin && cd $_ && git init -b main`

- [ ] **Step 2: Root files**

- `package.json`: `name: "margin"`, `private: true`, `type: "module"`, `packageManager: "pnpm@9.15.0"`, `engines.node: ">=22"`, `pnpm.onlyBuiltDependencies: ["esbuild", "lightningcss", "workerd"]`. devDependencies: `typescript`, `eslint`, `@tanstack/eslint-config`, `prettier`. Scripts:
  - `dev`: `pnpm --filter @margin/web dev`
  - `build` / `test` / `lint` / `typecheck`: `pnpm -r <same name>`
  - `format`: `prettier --write .`; `check`: `prettier --check .`
- `pnpm-workspace.yaml`: `packages: ['apps/*', 'packages/*']`.
- `tsconfig.base.json`: the spike's `compilerOptions` minus `paths` and `types` (target ES2022, jsx react-jsx, module ESNext, bundler resolution, strict, noUnused*, verbatimModuleSyntax, noEmit, skipLibCheck, etc.).
- `eslint.config.js`: the spike's config (tanstackConfig + the same rule offs), plus ignores for `**/routeTree.gen.ts`, `**/dist`, `**/.wrangler`.
- `prettier.config.js`: per Global Constraints.
- `.prettierignore`: `pnpm-lock.yaml`, `**/routeTree.gen.ts`, `**/dist`, `**/.wrangler`, `**/.tanstack`, `pipeline/.venv`, `pipeline/uv.lock`.
- `.gitignore`: the spike's generic entries (`node_modules`, `.DS_Store`, `dist`, `dist-ssr`, `*.local`, `.env`, `.dev.vars`, `.tanstack`, `.wrangler`, `.output`, `.nitro`, `.vinxi`) — not its books/spike lines (Task 2 adds pipeline lines).

- [ ] **Step 3: `apps/web` config**

- `package.json`: `name: "@margin/web"`, `private`, `type: module`, `imports: { "#/*": "./src/*" }`. Scripts: `dev: vite dev --port 3000`, `build: vite build`, `preview: vite preview`, `test: vitest run`, `lint: eslint .`, `typecheck: tsc --noEmit`, `deploy: vite build && wrangler deploy`. Dependencies per Global Constraints.
- `tsconfig.json`: `extends: "../../tsconfig.base.json"`, `compilerOptions.paths: { "#/*": ["./src/*"] }`, `types: ["vite/client"]`, `include: ["**/*.ts", "**/*.tsx"]`.
- `eslint.config.js`: `export { default } from '../../eslint.config.js'`.
- `vite.config.ts`: same as the spike's.
- `vitest.config.ts`: as the spike's, with `environment: 'jsdom'`.
- `wrangler.jsonc`: `name: "margin-web"`, `compatibility_flags: ["nodejs_compat"]`, `main: "@tanstack/react-start/server-entry"`, `compatibility_date`: today (`2026-12-15`). If wrangler says the runtime doesn't support it, use the newest date it names.
- `src/router.tsx`: same as the spike's.
- `src/routes/__root.tsx`: same as the spike's, with no theme-color metas. Title `Margin`.
- `src/styles.css`: `@import 'tailwindcss';` only.

- [ ] **Step 4: Write the failing test** `apps/web/src/components/Home.test.tsx`

```tsx
import { render, screen } from '@testing-library/react'
import { Home } from './Home'

test('shows the product name', () => {
  render(<Home />)
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Margin')
})
```

(Add `globals: true` to vitest config, or import `test`/`expect` from `vitest`.)

- [ ] **Step 5: Install and run it to verify it fails**

`pnpm install && pnpm test` → FAIL: cannot resolve `./Home`.

- [ ] **Step 6: Implement**

`Home()` in `src/components/Home.tsx`: a centred `<main>` with `<h1>Margin</h1>` and `<p>Classroom cards are coming.</p>`, Tailwind classes. `src/routes/index.tsx`: `createFileRoute('/')({ component: Home })`.

- [ ] **Step 7: Verify everything from the root**

- `pnpm test` → 1 passed
- `pnpm typecheck` → no errors. First run `pnpm build` once if `routeTree.gen.ts` is missing; it gets generated and committed.
- `pnpm lint` → no errors
- `pnpm build` → builds without errors and writes `apps/web/dist/`
- `pnpm dev` in the background, then `curl -s localhost:3000 | grep -c '<h1[^>]*>Margin</h1>'` → `1`. Stop the server.
- `cd apps/web && pnpm test` → 1 passed (scripts work from the package too)
- `rm -rf node_modules apps/web/node_modules && pnpm install` → finishes with no "ignored build scripts" warning

- [ ] **Step 8: Commit**

`git add -A && git commit -m "Set up pnpm workspace with blank web app"`

---

### Task 2: `pipeline/` (empty uv project)

**Files:**

- Create: `pipeline/pyproject.toml`, `pipeline/.python-version`, `pipeline/src/margin_pipeline/__init__.py`, `pipeline/uv.lock` (generated)
- Modify: root `package.json` (script), `.gitignore`
- Test: `pipeline/tests/test_smoke.py`

**Interfaces:**

- Produces: root script `pipeline:test`; module `margin_pipeline` with `__version__ = "0.1.0"`.

- [ ] **Step 1: Write the failing test** `pipeline/tests/test_smoke.py`

```python
import margin_pipeline

def test_package_imports():
    assert margin_pipeline.__version__ == "0.1.0"
```

- [ ] **Step 2: Project files**

`pyproject.toml`: `name = "margin-pipeline"`, `version = "0.1.0"`, `description = "Builds Margin courses from source decks."`, `requires-python = ">=3.12,<3.13"`, `dependencies = []`, dev group `pytest>=8`, hatchling build with `packages = ["src/margin_pipeline"]`, `[tool.pytest.ini_options] testpaths = ["tests"]`. `.python-version`: `3.12`. Leave `__init__.py` empty for now.

- [ ] **Step 3: Run to verify it fails**

`cd pipeline && uv run pytest` → FAIL: `AttributeError: ... no attribute '__version__'`

- [ ] **Step 4: Implement**

`__init__.py`: `__version__ = "0.1.0"`.

- [ ] **Step 5: Wire into root and gitignore**

- Root script `pipeline:test`: `cd pipeline && uv run pytest`.
- `.gitignore` additions: `pipeline/.venv`, `pipeline/out/`, `pipeline/decks/`, `*.apkg`, `*.epub`, `__pycache__/`, `.pytest_cache/`.

- [ ] **Step 6: Verify**

`pnpm pipeline:test` from root → 1 passed. `git status --short` shows no `.venv` or `__pycache__`.

- [ ] **Step 7: Commit**

`git add -A && git commit -m "Add empty Python pipeline project"`

---

### Task 3: AGENTS.md / CLAUDE.md, README, specs

**Files:**

- Create: `AGENTS.md`, `CLAUDE.md`, `README.md`, `apps/web/AGENTS.md`, `apps/web/CLAUDE.md`, `pipeline/AGENTS.md`, `pipeline/CLAUDE.md`
- Copy: from `/Users/cuong/Project/duoread/docs/superpowers/`: `specs/2026-12-14-classroom-cards-design.md`, `specs/2026-12-15-margin-monorepo-design.md`, `plans/2026-12-15-margin-monorepo.md`, into the same paths under `margin/docs/superpowers/`

- [ ] **Step 1: Root `AGENTS.md`** (short, plain, under ~120 lines). Sections:
  - **What Margin is:** a daily vocabulary habit for students, followed by their teachers. First product: classroom cards (link the spec). `duoread` was the spike; nothing is copied from it.
  - **Product rules:** keep each feature to one simple idea first, and defer extras. Never commit copyrighted decks, books or audio: courses need a deck the school owns or may use, and source decks live in gitignored `pipeline/decks/`.
  - **Layout:** the tree from the spec's Layout section, one line per folder.
  - **Commands:** every root script, with one line each.
  - **Where code goes:** the spec's "Where future code goes" section, nearly verbatim. Also: shared packages (`packages/*`, named `@margin/*`) are made only when a second app needs the code, with auth the likely first one. No Turborepo, no separate repos until really needed.
  - **Conventions:** TypeScript strict; Prettier style; tests next to the code (`*.test.ts(x)`); specs go in `docs/superpowers/specs/` and plans in `docs/superpowers/plans/`.
- [ ] **Step 2: `apps/web/AGENTS.md`:** the stack (TanStack Start on Cloudflare Workers via `@cloudflare/vite-plugin`, Tailwind 4, Vitest + jsdom); the `#/*` import alias; that `routeTree.gen.ts` is generated and committed; that `vitest.config.ts` is kept separate so tests skip the Worker/Start plugins; and the package's scripts.
- [ ] **Step 3: `pipeline/AGENTS.md`:** a uv project, not a pnpm package. Run it with `uv run …` from `pipeline/`. Future job: `.apkg` + per-deck config → `out/<course>/course.json` + media. Publishing to D1/R2 is done by a TS script in `apps/web`, which owns the `course.json` schema; the pipeline validates against the JSON Schema it exports. `decks/` and `out/` are gitignored.
- [ ] **Step 4: `CLAUDE.md` files:** three files, each exactly `@AGENTS.md`.
- [ ] **Step 5: `README.md`:** one paragraph on what Margin is, the setup (`pnpm install`, `uv sync --project pipeline`), `pnpm dev`, and a pointer to `AGENTS.md`.
- [ ] **Step 6: Copy the specs and this plan; in the copied monorepo spec, change "Status: approved" to "Status: done".**
- [ ] **Step 7: Verify**
  - `pnpm format && pnpm check` → "All matched files use Prettier code style!"
  - `pnpm test && pnpm typecheck && pnpm lint && pnpm pipeline:test` → all pass
  - `git ls-files | grep -Ei '\.(apkg|epub|mp3)$|/dist/|\.wrangler|\.venv|pipeline/out'` → no output
  - `cat CLAUDE.md apps/web/CLAUDE.md pipeline/CLAUDE.md` → three lines, each `@AGENTS.md`
- [ ] **Step 8: Commit**

`git add -A && git commit -m "Add agent docs, README and specs"`
