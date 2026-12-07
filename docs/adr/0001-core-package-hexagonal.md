# 0001. Backend = on-device core package with hexagonal architecture

**Status:** Accepted, 2026-12-07

## Context

Cimeli has no server. The app keeps the catalogue and the collection in SQLite on the phone, fetches card data from the TCGdex HTTP API, and reads cards with on-device OCR (ML Kit). It works offline after the first catalogue sync.

About 6,900 lines in, the code already has some seams: a `Db` interface (`db/types.ts`) with expo-sqlite and node:sqlite implementations, an injectable `FetchJson` for TCGdex, and one file that imports the OCR plugin. But screens import SQL-level modules directly (`db/meta`, `dex/*`, `catalog/sync`, `catalog/tcgdex`), so business rules, persistence and UI are mixed and every screen knows the database.

Options considered: a real server (thin client, hosting, accounts, loses offline); full Clean Architecture layers per feature (too much ceremony for this size); a hexagonal core that runs on the phone.

## Decision

Split the code into a **backend** and a **frontend** that run in the same app:

- **Backend = `packages/core`**, built as ports and adapters (hexagonal):
  - `domain/`: pure types and rules (card codes, completion, binder slots, variants, auto-accept). No I/O, no React, no Expo.
  - `application/`: use-cases, one function or small class per user intent (`scanCode`, `addCopy`, `createSetBinder`, `syncCatalog`, ...). They depend only on domain and ports.
  - `ports/`: interfaces for everything outside: catalogue source (TCGdex), repositories (collection, binders, prefs, scans, meta), text recogniser (OCR), clock.
  - `adapters/`: implementations that need no native module: SQL repositories over the `Db` port, TCGdex over HTTP, in-memory and fixture adapters for tests and E2E.
- **Frontend = `apps/mobile`**: Expo Router routes, screens and UI components, i18n, plus the **native adapters** (expo-sqlite `Db`, ML Kit OCR, camera). The app wires adapters into the core once at startup (a composition root) and screens call use-cases only. Screens never import SQL, `Db`, or TCGdex.

Feature modules inside core: `catalog`, `collection` (copies, completion, binders, prefs, scan history), `recognition`.

## Consequences

- Core is testable in plain Node (Jest, node:sqlite) without React Native.
- The core could move onto a server later without changing its domain or use-cases; only adapters change.
- A lint rule (import boundaries) enforces: `packages/core` never imports `react`, `react-native`, `expo*`; `domain/` imports nothing outside `domain/`; `apps/mobile/src/screens|app|ui` never import `adapters/` or SQL directly.
- Migration happens per feature in separate PRs (see 0003), behaviour unchanged, existing tests kept green.
