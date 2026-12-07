# 0001. Backend = on-device core package with hexagonal architecture

**Status:** Accepted, 2026-12-07

## Context

Cimeli has no server. The app keeps the catalogue and the collection in SQLite on the phone, fetches card data from the TCGdex HTTP API, and reads cards with on-device OCR (ML Kit). It works offline after the first catalogue sync.

About 6,900 lines in, the code already has some seams: a `Db` interface (`db/types.ts`) with expo-sqlite and node:sqlite implementations, an injectable `FetchJson` for TCGdex, and one file that imports the OCR plugin. But screens import SQL-level modules directly (`db/meta`, `dex/*`, `catalog/sync`, `catalog/tcgdex`), so business rules, persistence and UI are mixed and every screen knows the database.

Options considered: a real server (thin client, hosting, accounts, loses offline); full Clean Architecture layers per feature (too much ceremony for this size); a hexagonal core that runs on the phone.

## Decision

Split the code into a **backend** and a **frontend** that run in the same app. Every external system (SQLite, TCGdex, OCR, the clock) is reached through a port and implemented by an adapter that lives **outside** the core.

- **Core = `packages/core`**: plain TypeScript, no runtime dependencies. It knows nothing about SQL, HTTP, React or Expo.
  - `domain/`: types and rules (card codes, completion, binder slots, variants, auto-accept). No I/O.
  - `application/`: use-cases, one function or small class per user intent (`scanCode`, `addCopy`, `createSetBinder`, `syncCatalog`, ...). They depend only on `domain/` and `ports/`.
  - `ports/`: interfaces for everything outside. Persistence uses the **repository pattern**: one repository per aggregate (`CollectionRepository`, `BinderRepository`, `PrefsRepository`, `ScanHistoryRepository`, `CatalogueRepository`), shaped by what the use-cases need, not by the tables. Plus `CatalogueSource` (remote card data), `TextRecognizer` (OCR) and `Clock`.
  - `testing/`: in-memory fakes of every port, used by use-case tests and by the E2E fixture catalogue. Exported as `@cimeli/core/testing`, never imported by production code.
- **Adapters**, one package per external system:
  - `packages/adapters-sqlite`: the repositories over SQLite. Owns the schema and migrations, written against its own small `SqlDatabase` interface (today's `Db`), so it does not depend on a driver.
  - `packages/adapters-tcgdex`: `CatalogueSource` over the TCGdex HTTP API, with `fetch` injected.
- **Frontend = `apps/mobile`**: Expo Router routes, screens, UI components and i18n, plus what needs a native module: the expo-sqlite driver for `SqlDatabase`, ML Kit `TextRecognizer`, camera. A single composition root wires drivers into adapters and adapters into use-cases at startup. Screens call use-cases only.

Feature modules inside core: `catalog`, `collection` (copies, completion, binders, prefs, scan history), `recognition`.

**Contract tests:** every repository port has one shared test suite, run against both its in-memory fake and its SQLite adapter (on node:sqlite). The fakes stay honest, so use-case tests can stay fast without drifting from the real database.

## Consequences

- Core tests run in plain Node with fakes only, no database. Adapter tests run on node:sqlite. Neither needs React Native.
- The core could move onto a server later without changing it; only adapters and the composition root change.
- Import boundaries, enforced by lint:
  - `packages/core` imports nothing outside itself;
  - `domain/` imports nothing outside `domain/`;
  - adapter packages import only `@cimeli/core` ports and types, and their own dependencies;
  - in `apps/mobile`, only the composition root imports adapter packages; screens, routes and UI never do, and never touch SQL, `SqlDatabase` or TCGdex.
- Mapping between rows and domain objects lives in the adapters. That is more code than screens querying tables, and it is the price of keeping SQL out of the core.
- Migration happens per feature in separate PRs (see 0003), with behaviour unchanged and existing tests kept green.
