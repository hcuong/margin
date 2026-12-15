# iOS App Setup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A SwiftUI app at `apps/ios` that builds, runs in the simulator, shows one "Margin" screen, and has config tests and lint, all driven from root `pnpm ios:*` scripts.

**Architecture:** XcodeGen's `apps/ios/project.yml` is the only project definition; `Margin.xcodeproj` is generated and gitignored. One shell script, `apps/ios/scripts/ios.sh`, holds every iOS command; root `package.json` scripts call it. `apps/ios` has no `package.json`, so pnpm ignores it.

**Tech Stack:** Xcode 16.4, Swift 6.1 (Swift 6 language mode), SwiftUI, Swift Testing, XcodeGen (Homebrew), `swift format` (bundled with Xcode 16).

**Spec:** `docs/superpowers/specs/2026-12-15-ios-app-setup-design.md`

## Global Constraints

- Work on a new branch `ios-setup` from `main`, in a worktree (`superpowers:using-git-worktrees`); `course-import` is unmerged, so don't touch it. Copy the uncommitted spec and this plan from the main checkout into the worktree.
- iOS 17.0 minimum, iPhone only (`TARGETED_DEVICE_FAMILY = 1`), portrait only, Swift 6 language mode.
- App name / display name `Margin`; bundle id `app.margin.ios`; no `DEVELOPMENT_TEAM`.
- Targets: `Margin` (application) and `MarginTests` (unit tests, Swift Testing). No UI test target.
- No networking, auth, API, course types or study screens. No changes to `apps/web` or `pipeline/`.
- No committed Xcode project, Info.plist, DerivedData or build output.
- Every `CLAUDE.md` contains exactly one line: `@AGENTS.md`.
- Prettier rules unchanged (no semicolons, single quotes, trailing commas); `pnpm check` must pass.
- Every commit message ends with a blank line then `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Fresh clone:** with no `Margin.xcodeproj` on disk, `pnpm ios:build` and `pnpm ios:test` must still work, because each one generates the project first. Task 1 deletes the project and the build folder, then runs both.
2. **XcodeGen missing:** `ios.sh` must stop with `xcodegen not found: brew install xcodegen`, not with a confusing xcodebuild error. Task 1 checks this with `PATH` stripped.
3. **pnpm unaffected:** `pnpm install`, `pnpm -r test` and the rest must not see `apps/ios`. Task 1 checks that `pnpm -r ls --depth -1` lists only `@margin/web`.
4. **Lint actually fails:** `pnpm ios:lint` must exit non-zero on a badly formatted Swift file, not just pass on clean code. Task 2 checks this with a deliberately bad edit.
5. **Different simulator:** a machine without an "iPhone 16" must be able to pick another simulator through `IOS_SIMULATOR`. Task 1 runs the tests with `IOS_SIMULATOR="iPhone 16e"`.

---

### Task 1: Xcode project, app shell, config tests, `pnpm ios:*` scripts

**Files:**

- Create: `apps/ios/project.yml`
- Create: `apps/ios/Margin/MarginApp.swift`, `apps/ios/Margin/ContentView.swift`
- Create: `apps/ios/Margin/Assets.xcassets/Contents.json`, `apps/ios/Margin/Assets.xcassets/AccentColor.colorset/Contents.json`
- Create: `apps/ios/MarginTests/AppConfigTests.swift`
- Create: `apps/ios/scripts/ios.sh` (executable)
- Modify: `package.json` (root scripts), `.gitignore`, `.prettierignore`

**Interfaces:**

- Produces: `apps/ios/scripts/ios.sh <gen|build|test|lint|format>`. It must run from any working directory, since it resolves paths from its own location. Env `IOS_SIMULATOR` (default `iPhone 16`) names the simulator. Root scripts `ios:gen`, `ios:build`, `ios:test`, `ios:lint`, `ios:format` each call `apps/ios/scripts/ios.sh <same word>`. Task 2 fills in `lint`/`format` and documents everything.

- [ ] **Step 1: Install XcodeGen and set up the branch**

Run: `brew install xcodegen && xcodegen --version`
Expected: prints a version. Then create the `ios-setup` worktree from `main` and copy the spec and this plan into it.

- [ ] **Step 2: Write `ios.sh` (`gen`, `build`, `test`) and the root scripts**

`ios.sh` uses `set -euo pipefail` and `cd`s to `apps/ios`. It checks `command -v xcodegen`; if that fails it prints `xcodegen not found: brew install xcodegen` to stderr and exits 1.

- `gen`: `xcodegen generate --quiet`.
- `build` / `test`: run `gen`, then `xcodebuild <build|test> -project Margin.xcodeproj -scheme Margin -destination "platform=iOS Simulator,name=${IOS_SIMULATOR:-iPhone 16}" -derivedDataPath build -quiet`.
- `lint` / `format`: leave as `echo "not yet" >&2; exit 1` until Task 2.
- Any other argument: print usage and exit 2.

Add the five root `ios:*` scripts. Gitignore: `apps/ios/Margin.xcodeproj/`, `apps/ios/build/`, `xcuserdata/`. Prettierignore: `apps/ios/build`, `apps/ios/Margin.xcodeproj`.

- [ ] **Step 3: Write `project.yml` and the app shell, without the Info.plist keys yet**

`project.yml` needs:

- project `name: Margin`;
- `deploymentTarget` iOS `17.0`;
- base settings `SWIFT_VERSION: 6.0`, `MARKETING_VERSION: 0.1.0`, `CURRENT_PROJECT_VERSION: 1`, `GENERATE_INFOPLIST_FILE: YES`;
- target `Margin` (`application`, iOS, sources `Margin`), with `PRODUCT_BUNDLE_IDENTIFIER: app.margin.ios` and `TARGETED_DEVICE_FAMILY: 1`;
- target `MarginTests` (`bundle.unit-test`, iOS, sources `MarginTests`, depends on `Margin`);
- scheme `Margin` that builds `Margin` and tests `MarginTests`.

Leave out the `INFOPLIST_KEY_*` settings for now; Step 6 adds them.

`MarginApp` is the `@main` `App` with one `WindowGroup { ContentView() }`. `ContentView` shows `Text("Margin")` with `.font(.largeTitle)`, centered.

Run: `pnpm ios:build`
Expected: exits 0. If signing errors come up for the simulator, add `CODE_SIGNING_ALLOWED: NO` to the `MarginTests` settings only, then re-run.

- [ ] **Step 4: Write the failing config tests in `MarginTests/AppConfigTests.swift`**

```swift
import Foundation
import Testing

struct AppConfigTests {
  private func info(_ key: String) -> Any? {
    Bundle.main.object(forInfoDictionaryKey: key)
  }

  @Test func displayNameIsMargin() {
    #expect(info("CFBundleDisplayName") as? String == "Margin")
  }

  @Test func bundleIdIsPlaceholder() {
    #expect(Bundle.main.bundleIdentifier == "app.margin.ios")
  }

  @Test func minimumOSIs17() {
    #expect(info("MinimumOSVersion") as? String == "17.0")
  }

  @Test func iPhonePortraitOnly() {
    #expect(info("UIDeviceFamily") as? [Int] == [1])
    #expect(info("UISupportedInterfaceOrientations") as? [String] == ["UIInterfaceOrientationPortrait"])
  }
}
```

The tests run hosted in the app (XcodeGen sets `TEST_HOST`), so `Bundle.main` is `Margin.app`.

- [ ] **Step 5: Run the tests to make sure they fail**

Run: `pnpm ios:test`
Expected: FAIL in `displayNameIsMargin` and `iPhonePortraitOnly`. The other two tests pass.

- [ ] **Step 6: Add the Info.plist keys to the `Margin` target in `project.yml`**

Add `INFOPLIST_KEY_CFBundleDisplayName: Margin`, `INFOPLIST_KEY_UILaunchScreen_Generation: YES` and `INFOPLIST_KEY_UISupportedInterfaceOrientations_iPhone: UIInterfaceOrientationPortrait`.

- [ ] **Step 7: Run the tests and make sure they pass, then check Review Focus 1, 2, 3 and 5**

Run each of these and check the expected result:

- `pnpm ios:test`: 4 tests pass.
- `rm -rf apps/ios/Margin.xcodeproj apps/ios/build && pnpm ios:build && pnpm ios:test`: both exit 0.
- `IOS_SIMULATOR="iPhone 16e" pnpm ios:test`: passes.
- `env PATH=/usr/bin:/bin apps/ios/scripts/ios.sh gen`: exits 1 and prints `xcodegen not found: brew install xcodegen`.
- `pnpm -r ls --depth -1`: lists only `@margin/web`.
- `git status --short`: shows no `.xcodeproj`, `build/` or `Info.plist`.
- `pnpm check`: passes.

- [ ] **Step 8: Commit**

```bash
git add docs/superpowers/specs/2026-12-15-ios-app-setup-design.md docs/superpowers/plans/2026-12-15-ios-app-setup.md \
  apps/ios package.json .gitignore .prettierignore
git commit -m "Add a SwiftUI iOS app shell built with XcodeGen"
```

### Task 2: Swift lint/format and docs

**Files:**

- Create: `apps/ios/.swift-format`, `apps/ios/AGENTS.md`, `apps/ios/CLAUDE.md`
- Modify: `apps/ios/scripts/ios.sh` (`lint`, `format`), root `AGENTS.md`

**Interfaces:**

- Consumes: `ios.sh` and the root `ios:*` scripts from Task 1.

- [ ] **Step 1: Write `.swift-format`**

Run: `swift format dump-configuration > apps/ios/.swift-format`, then keep the defaults (2-space indent, line length 100).

- [ ] **Step 2: Write the `lint` and `format` commands in `ios.sh`**

- `lint`: `swift format lint --strict --recursive --configuration .swift-format Margin MarginTests`.
- `format`: the same paths with `format --in-place --recursive`.
- Neither needs XcodeGen, so the xcodegen check runs only for `gen`, `build` and `test`.

- [ ] **Step 3: Check that lint fails on bad formatting (Review Focus 4), then passes**

Add `let  x=1` (two spaces, no spaces around `=`) inside `ContentView.swift`'s `body`.
Run: `pnpm ios:lint`. Expected: non-zero exit, with a warning pointing at `ContentView.swift`.
Remove the line and run `pnpm ios:format && pnpm ios:lint`. Expected: exit 0, and `git diff` shows only formatting changes, if any.

- [ ] **Step 4: Write the docs**

- `apps/ios/CLAUDE.md`: `@AGENTS.md`.
- `apps/ios/AGENTS.md` covers:
  - the stack, from the header above;
  - that `project.yml` is the source of truth, never the `.xcodeproj`, and that new files need `pnpm ios:gen`, which `ios:build`/`ios:test` run anyway;
  - the commands and `IOS_SIMULATOR`;
  - the settings from Global Constraints;
  - that tests use Swift Testing in `MarginTests/`, one file per source file;
  - that the app is online-only, so scheduling and grading stay on the server, and the `course.json` format is owned by `apps/web` and mirrored as `Codable` types when needed;
  - the `.gitignore` media rule (`*.png` etc.): app icons need a `!` exception line.
- Root `AGENTS.md`:
  - add `apps/ios/  # the iOS app: SwiftUI, project generated by XcodeGen` to the layout tree;
  - add a note under the layout that `apps/ios` is not a pnpm package;
  - add the five `ios:*` rows to the commands table;
  - add "(plus `pnpm ios:test && pnpm ios:lint` if `apps/ios` changed)" to the "Before calling work done" line.

- [ ] **Step 5: Verify everything**

Run: `pnpm test && pnpm typecheck && pnpm lint && pnpm check && pnpm ios:test && pnpm ios:lint`
Expected: all exit 0.

- [ ] **Step 6: Commit**

```bash
git add apps/ios AGENTS.md
git commit -m "Lint Swift with swift format and document the iOS app"
```
