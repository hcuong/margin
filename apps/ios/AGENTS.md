# apps/ios

The Margin iOS app: a native SwiftUI app for iPhone. Read the root `AGENTS.md`
first. For now it is a one-screen shell; features come later.

## Stack

- SwiftUI, Swift 6 language mode, Xcode 16 (Swift 6.1).
- XcodeGen builds the Xcode project from `project.yml`.
- Swift Testing for unit tests; `swift format` (bundled with Xcode 16) for lint
  and format.

## The project file

`project.yml` is the only definition of the project. `Margin.xcodeproj` is
generated and gitignored: never edit it, and never commit it. Change targets
and build settings in `project.yml`, then run `pnpm ios:gen` (`ios:build` and
`ios:test` run it for you). New Swift files in `Margin/` or `MarginTests/` need
a re-generate before Xcode sees them.

Opening in Xcode: `pnpm ios:gen`, then open `apps/ios/Margin.xcodeproj`.

## Commands

Run from the repo root; all of them go through `scripts/ios.sh`:

| Command           | What it does                                                      |
| ----------------- | ----------------------------------------------------------------- |
| `pnpm ios:gen`    | Generate `Margin.xcodeproj` from `project.yml`                    |
| `pnpm ios:build`  | Generate, then build for the simulator                            |
| `pnpm ios:test`   | Generate, then run the tests; prints the count and why any failed |
| `pnpm ios:lint`   | `swift format lint --strict`; fails on any warning                |
| `pnpm ios:format` | `swift format` in place                                           |

Needs Xcode and `brew install xcodegen`. Builds go to `apps/ios/build/`
(gitignored). The simulator defaults to `iPhone 16`; pick another with
`IOS_SIMULATOR="iPhone 16e" pnpm ios:test` (see
`xcrun simctl list devices available`).

## Settings

Pinned by `MarginTests/AppConfigTests.swift`; change the test with the setting.

- iOS 17.0 minimum, iPhone only, portrait only.
- Display name `Margin`, bundle id `app.margin.ios` (placeholder until the App
  Store listing), no signing team (the simulator needs none).
- No app icon yet (`ASSETCATALOG_COMPILER_APPICON_NAME` is empty). The root
  `.gitignore` ignores `*.png`, so an icon needs a `!path` exception line there.

## Conventions

- Code in `Margin/`, tests in `MarginTests/`: `Foo.swift` →
  `MarginTests/FooTests.swift`. Write the failing test first.
- 2-space indent, 100-column lines (`.swift-format`).
- The app is online-only: scheduling and grading stay on the server. `apps/web`
  owns the `course.json` format; mirror it as `Codable` types here when the app
  needs it, never the other way round.
