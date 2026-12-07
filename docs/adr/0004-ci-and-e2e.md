# 0004. CI: unit and UI tests, typecheck, lint, E2E on Android and iOS

**Status:** Accepted, 2026-12-07. Amended in place the same day, before merge: the fixture seam is named to match 0001. CI trigger widened to PRs into any base branch by 0007.

## Context

Jest + React Native Testing Library already cover domain logic and screens. Maestro exists but only launches the app and is not run anywhere. ML Kit OCR cannot run in the iOS simulator (no arm64-simulator build; `CIMELI_SIM=1` leaves it out), and OCR cannot be driven from a camera in any emulator. The first launch downloads the catalogue from TCGdex. The repository is private on the free plan, where macOS runner minutes count 10x; the owner will make it public after a history scan, which makes standard runners free.

## Decision

GitHub Actions, on every PR to `main` and on every push to `main`:

1. **`checks` (ubuntu):** `npm ci`, typecheck (`tsc --noEmit`) for every workspace, lint (`expo lint` / ESLint, including the 0001 import-boundary rules), Jest for every workspace.
2. **`e2e-android` (ubuntu, Android emulator with KVM):** build a debug/E2E Android app via `expo prebuild` + Gradle, run the Maestro flows.
3. **`e2e-ios` (macos):** `CIMELI_SIM=1` simulator build, run the same Maestro flows.

E2E rules:

- E2E builds use a **bundled fixture catalogue**: a small, fixed set of recorded TCGdex responses injected into the TCGdex adapter's `FetchJson` (see 0001), selected by a build-time flag. CI never calls TCGdex.
- Scanning in E2E goes through the manual "type a code line" path; OCR itself is covered by unit tests.
- Flows on both platforms: first launch (catalogue gate completes), manual code entry adds a card, set page shows completion, create a set binder.
- Android is a new target: making the app build and run on Android is part of this work.

Caching: npm, Gradle, CocoaPods and the Maestro CLI. Jobs that fail on infrastructure are re-run, never skipped; no test is disabled to get green.
