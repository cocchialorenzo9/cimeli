# Cimeli

*Cimeli* is Italian for treasured mementos and memorabilia. Working name during planning: Raccolta, which is what the docs in `docs/` still call it.

> Name note: the EU trademark CIMELIA (no. 017967984, registered for software and related services) is one letter away. Get a trademark lawyer's view before filing or launching publicly.

A collector's pokedex: point the phone at a Pokémon card and it identifies the card (set, number, name, illustrator) so it can be added to a personal catalogue. First target: iPhone, Japanese cards. Android and testers come after.

## Status

Day-1 spike (T1) works on an iPhone 17 with Japanese cards. T2-T6 are in, and the screens (T5) are built but not yet tried on a phone: Sets (JA / IT / EN, series chips, completion rings), Set page (All / Owned / Missing, search), Card page (artist, rarity, variants, Cardmarket price line, my copies), Scan (camera, "Is this:" confirmation sheet with the card picture, manual search), Collection (my cards, scan history) and Settings (language, catalogue update). The UI is English by default, follows the phone's language (Italian supported) and can be forced in Settings. See `docs/test-plan.md` and `docs/design-and-eng-review.md` (tasks T1-T6).

## Layout

- `docs/` design doc + eng review, test plan, and the design canvas (`raccolta-design.html`).
- `apps/mobile/` Expo (React Native) dev-client app.
  - `src/recognition/` OCR wrapper (the only file that imports the OCR plugin), number/total parser, catalogue resolver, frame voting, corner-strip ROI.
  - `src/recognition/jaSets.json` Japanese set ids with printed totals, from TCGdex (used by the recognition tests; the app reads sets from the local catalogue).
  - `src/recognition/resolver.ts` printed code -> catalogue card, plus `autoAccept.ts` and `variants.ts` (auto-accept and prefill rules).
  - `src/catalog/` bulk ja + it + en sync with series (`sync.ts`), first-run `CatalogGate`, set list and card search (`sets.ts`), cached card details and prices (`detail.ts`).
  - `src/app/` Expo Router routes (tabs: Sets, Scan, Collection, Settings; set and card pages). `src/screens/` and `src/scan/` hold the screens, `src/ui/` shared pieces, `src/i18n/` English and Italian strings.
  - `src/db/` SQLite schema and a small `Db` interface (expo-sqlite in the app, node:sqlite in tests).
  - `src/dex/` owned copies and duplicates, set completion and filters, scan history retention.
  - `patches/` patch for `expo-dev-launcher` on Xcode 27.0, applied by `postinstall`.

## Run on an iPhone

Needs Xcode, CocoaPods, a free Apple ID signed in to Xcode, and Developer Mode on the phone.

```bash
cd apps/mobile
npm install
npx expo prebuild --platform ios      # ios/ is generated and not committed
# set your signing team once: open ios/Cimeli.xcworkspace -> Signing & Capabilities
npx expo run:ios --device
```

If the device install fails with `ApplicationVerificationFailed`, delete `Cimeli.app` from `DerivedData/Cimeli-*/Build/Products/Debug-iphoneos/` and rebuild.

## Run in the iOS Simulator

Google ML Kit (the OCR engine) has no arm64-simulator build, so simulator builds leave the OCR plugin out. Set `CIMELI_SIM=1` for `pod install`, the build and Metro; the Scan tab then shows a "type a code line" box instead of the camera. Every other screen is the real one. Run the same `pod install` **without** `CIMELI_SIM` before building for the phone again.

```bash
cd apps/mobile/ios && CIMELI_SIM=1 pod install && cd ..
CIMELI_SIM=1 npx expo run:ios --device "iPhone 17" --no-bundler
CIMELI_SIM=1 npx expo start --dev-client
```

## Tests

```bash
cd apps/mobile
npm run typecheck   # tsc --noEmit
npm run lint        # eslint (eslint-config-expo)
npm test            # Jest + React Native Testing Library
maestro test .maestro/   # needs an iOS simulator with the dev build
```

CI (`.github/workflows/ci.yml`) runs typecheck, lint and Jest on every PR and on pushes to `main`. End-to-end jobs (Maestro on Android and iOS) are coming in a follow-up PR.

## Contributing / releases

- Every change goes through a PR to `main`, squash-merged, with the checks green. The PR description is 3 bullets (`.github/pull_request_template.md`) that become the squash commit body; risk assessment, test plan and review go in a "Review notes" comment (`.github/review-notes-template.md`).
- Architecture decisions and the workflow rules are in `docs/adr/`. How PRs are reviewed: ADR 0007 and `REVIEW.md`.
- Releases are git tags: push an annotated `vX.Y.Z` tag on a commit of `main`. The `release` workflow re-runs the checks and creates a GitHub Release with generated notes. The app version and build number come from the tag and run number (`app.config.ts`); without `APP_VERSION` (local builds) the version is the highest annotated `vX.Y.Z` tag merged into HEAD (pre-releases and lightweight tags are ignored), or `0.0.1` (with a warning) when there is none, git is unavailable, or it is `0.0.0`. The tag must be an annotated tag. Until the E2E jobs land (PR 2), a release is gated on typecheck, lint and Jest only.
