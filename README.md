# Cimeli

*Cimeli* is Italian for treasured mementos and memorabilia. Working name during planning: Raccolta, which is what the docs in `docs/` still call it.

> Name note: the EU trademark CIMELIA (no. 017967984, registered for software and related services) is one letter away. Get a trademark lawyer's view before filing or launching publicly.

A collector's pokedex: point the phone at a Pokémon card and it identifies the card (set, number, name, illustrator) so it can be added to a personal catalogue. First target: iPhone, Japanese cards. Android and testers come after.

## Status

Day-1 spike (T1) works on an iPhone 17 with Japanese cards: the camera reads the printed code line (e.g. `SV8 031/106`), votes across frames, resolves the set from the TCGdex catalogue, and shows the English and Japanese name. Next: catalogue sync (T2), then the screens (T3-T5). See `docs/test-plan.md` and `docs/design-and-eng-review.md` (tasks T1-T6).

## Layout

- `docs/` design doc + eng review, test plan, and the design canvas (`raccolta-design.html`).
- `apps/mobile/` Expo (React Native) dev-client app.
  - `src/recognition/` OCR wrapper (the only file that imports the OCR plugin), number/total parser, catalogue resolver, frame voting, corner-strip ROI.
  - `src/recognition/jaSets.json` Japanese set ids with printed totals, from TCGdex.
  - `src/catalog/lookup.ts` live card lookup (spike only; replaced by the local catalogue in T2).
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

## Tests

```bash
cd apps/mobile && npm test
```
