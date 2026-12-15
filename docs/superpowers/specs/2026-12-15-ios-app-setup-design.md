# iOS app setup

Status: draft for review · 2026-12-15

## Why

We want an iOS app for Margin, with performance first. This step only sets up
the project so it builds, runs and tests from the repo; features come later.
The classroom-cards v1 spec still lists "a mobile app" as a non-goal; this setup
doesn't change v1's scope.

## Goals

- A SwiftUI app at `apps/ios` that builds and runs in the iOS simulator and
  shows one placeholder screen ("Margin").
- One unit test that runs from the command line.
- Root `pnpm` scripts to generate, build and test it, so it fits the existing
  workflow.
- `apps/ios/AGENTS.md` (+ `CLAUDE.md` with `@AGENTS.md`), and the root
  `AGENTS.md` updated (layout, commands, "before calling work done").

## Non-goals

- Networking, auth, API calls, course/card types, study screens.
- Signing, TestFlight, App Store, app icon, CI.
- Android, shared packages, changes to `apps/web`.

## Anti-goals

- An Xcode project only Xcode can edit. The project must be plain text that
  reviews and merges cleanly.
- Pulling the web app's code or the v1 scope into this step.

## Approaches

1. **Native SwiftUI** (picked). Best performance and iOS feel. Can't share
   TypeScript, but the app is online-only, so scheduling and grading stay on the
   server and the app is a client. Android later would be a second codebase.
2. Expo (React Native). Shares TypeScript and the zod types, Android nearly free;
   a step below SwiftUI in feel, plus Metro/pnpm monorepo config.
3. Capacitor wrapping the web app. Dropped: slowest, works against the goal.

## Design

- **Location:** `apps/ios/`. Not a pnpm package (no `package.json`), so pnpm
  skips it; like `pipeline/`, it sits beside the JS workspace.
- **Project file:** XcodeGen. `apps/ios/project.yml` is the source of truth;
  the generated `Margin.xcodeproj` is gitignored. _(My call: avoids hand-merging
  `project.pbxproj`; costs one `brew install xcodegen`.)_
- **Targets:** `Margin` (iOS app) and `MarginTests` (unit tests, Swift Testing).
  No UI test target yet.
- **Settings:** iOS 17 minimum (for `@Observable`), Swift 6 language mode,
  iPhone only, portrait. Bundle id placeholder `app.margin.ios`, no team set
  (simulator needs no signing). _(My calls; easy to change before the first
  upload.)_
- **Layout:**

  ```
  apps/ios/
  ├── AGENTS.md, CLAUDE.md
  ├── project.yml
  ├── .swift-format
  ├── Margin/         # MarginApp.swift, ContentView.swift, Assets.xcassets
  └── MarginTests/    # one smoke test
  ```

- **Formatting:** `swift format` (ships with Xcode 16) with a committed
  `.swift-format`; Prettier keeps ignoring Swift files.
- **Root scripts:**

  | Command           | What it does                                      |
  | ----------------- | ------------------------------------------------- |
  | `pnpm ios:gen`    | `xcodegen` → `apps/ios/Margin.xcodeproj`          |
  | `pnpm ios:build`  | Generate, then `xcodebuild build` for a simulator |
  | `pnpm ios:test`   | Generate, then `xcodebuild test` on a simulator   |
  | `pnpm ios:lint`   | `swift format lint --strict` over `apps/ios`      |
  | `pnpm ios:format` | `swift format --in-place` over `apps/ios`         |

  `pnpm test` stays JS-only; "before calling work done" adds
  `pnpm ios:test && pnpm ios:lint` when `apps/ios` changed.

## Left to the builder

- Exact simulator destination (pick an installed iPhone; don't hard-code an OS
  version that may not exist).
- `.gitignore` entries (`*.xcodeproj`, `DerivedData/`, `xcuserdata/`, build output).
