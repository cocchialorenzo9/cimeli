# Architecture

Cimeli uses a **hexagonal (ports and adapters) architecture**. Core holds the product's rules and declares the *ports* it needs
from the outside world. Each outside capability (camera, and later storage, network, ...) is an *adapter* in its own module
that implements a port. Core never imports an adapter; adapters import Core.

```
apps/mobile/src/
  core/                 the hexagon: rules, vocabulary, ports. No native or vendor imports.
    ports/              interfaces Core needs (CardCamera.ts, ...) + the React glue that provides them
    recognition/        reading a card code line, voting, resolving to a set and card (pure logic)
  camera/               adapter module: implements the CardCamera port
    index.ts            selectCardCamera(): the one check that picks the adapter for this build
    visionCameraOutput.ts   iOS: vision-camera + the OCR plugin's own camera output
    ocrFrames.ts            Android: vision-camera frame output + the plugin's text recognizer
    noCamera.ts             no camera (iOS Simulator build, unsupported device)
  app/                  composition root (expo-router): the only place that wires adapters to ports
  catalog/ dex/ db/ scan/ screens/ ui/ i18n/   existing code, see "Migration" below
```

## Rules

1. **Dependencies point inward.** `camera/` may import from `core/`. `core/` never imports from `camera/` or from any
   adapter, and never imports `react-native-vision-camera`, `vision-camera-ocr-plugin` or other native or vendor packages.
2. **A port is declared in Core**, in `core/ports/`, in Core's own vocabulary (`TextFrame`, `CameraStatus`), not the
   vendor's. An adapter converts between the two. Vendor types must not leak through a port.
3. **One adapter module per outside capability**, as a sibling of `core/` (`src/camera/`, later e.g. `src/storage/`).
   Adapters do not import each other.
4. **Wiring happens once, at the composition root** (`src/app/_layout.tsx`). `selectCardCamera()` runs at module load and
   picks the implementation from the platform and the build (Simulator stub, iOS, Android). The chosen hook is then
   stable for the life of the app, which is what lets it be a React hook behind a context.
5. **UI and screens ask Core for a capability, never an adapter.** `ScanScreen` calls `useCardCamera()` from
   `core/ports/CardCameraProvider`. It must not import `react-native-vision-camera` or anything from `src/camera/`.
6. **Adapters are small and replaceable.** Swapping the OCR engine or the camera library means editing one adapter
   file. Core, its tests and the screens stay as they are.
7. **Test Core without hardware.** Core tests use plain data (`TextFrame`s, in-memory DB). An adapter is tested by
   running it on a device or emulator, and the Android emulator's virtual scene can show a card poster for that.

## The CardCamera port

Declared in `core/ports/CardCamera.ts`. A camera adapter is a React hook, `UseCardCamera`:

- input: `{ active, onFrame(TextFrame), onError? }`
- output: `{ status, requestPermission(), openSettings(), preview }`, where `status` is `ready`, `permission-needed`,
  `permission-blocked` or `unavailable`, and `preview` is the element to render behind the scan guide.

Why one adapter per platform: on Android the OCR plugin's own camera output is rejected by Vision Camera 5.2.5's
camera session (`Cannot convert ... to NativeState<HybridCameraOutputSpec>`), so Android reads frames with
`useFrameOutput` and runs the plugin's `TextRecognizer` on each. iOS keeps the plugin's output. Both give Core the same
`TextFrame`.

## Adding a new adapter or port

1. Write the port in `core/ports/` in Core's words, plus a test double if Core code needs one in tests.
2. Create `src/<capability>/` with one file per implementation and an `index.ts` with a `select...()` function.
3. Provide it from `src/app/_layout.tsx`. Never import the adapter from Core or from a screen.

## Migration

`catalog/`, `dex/`, `db/`, `scan/`, `screens/` and `ui/` predate this architecture and still sit beside `core/`. Move
them in when you touch them: pure rules and vocabulary go into `core/`, storage and network become adapters. Known
debt: `core/recognition` still imports types from `db/` (`Db`, `Lang`); the fix is a storage port in `core/ports/`.
`metro.config.js` swaps the OCR plugin for `camera/ocrStub.ts` when `CIMELI_SIM=1`, and `camera/index.ts` detects that
stub and selects `noCamera`.
