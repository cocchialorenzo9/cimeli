# 0001. Backend = on-device core package with hexagonal architecture

**Status:** Accepted, 2026-12-07. Amended in place the same day, before merge, at the owner's request: the first draft put the SQL repositories and the TCGdex client in `packages/core/adapters/`; they now live outside core. Review of that change added the `CollectionQueries` read port, the atomicity rules with the detail-write exception, the `meta` key owners and the E2E fixture seam.

## Context

Cimeli has no server. The app keeps the catalogue and the collection in SQLite on the phone, fetches card data from the TCGdex HTTP API, and reads cards with on-device OCR (ML Kit). It works offline after the first catalogue sync.

About 6,900 lines in, the code already has some seams: a `Db` interface (`db/types.ts`) with expo-sqlite and node:sqlite implementations, an injectable `FetchJson` for TCGdex, and one file that imports the OCR plugin. But screens import SQL-level modules directly (`db/meta`, `dex/*`, `catalog/sync`, `catalog/tcgdex`), so business rules, persistence and UI are mixed and every screen knows the database.

Options considered: a real server (thin client, hosting, accounts, loses offline); full Clean Architecture layers per feature (too much ceremony for this size); a hexagonal core that runs on the phone; adapters inside the core package (SQL repositories over a `Db` port), dropped because core would still know SQL and the schema.

## Decision

Split the code into a **backend** and a **frontend** that run in the same app. Every external system (SQLite, TCGdex, OCR, the clock) is reached through a port in core; its adapter lives **outside** core.

- **Core = `packages/core`**: plain TypeScript, no runtime dependencies. It knows nothing about SQL, HTTP, React or Expo.
  - `domain/`: types and rules (card codes, completion, binder slots, variants, auto-accept). No I/O.
  - `application/`: use-cases, one function or small class per user intent (`scanCode`, `addCopy`, `createSetBinder`, `syncCatalog`, ...). They depend only on `domain/` and `ports/`.
  - `ports/`: interfaces for everything outside.
    - **Repositories** (write side), one per aggregate: `CollectionRepository`, `BinderRepository`, `PrefsRepository`, `ScanHistoryRepository`, `CatalogueRepository`. Shaped by what the use-cases need, not by the tables.
    - **Queries** (read side): `CollectionQueries` serves views that join several aggregates, such as completion per set, set lists with owned counts, filtered collection views and scan history with card data. The joins live in the adapter.
    - **External services:** `CatalogueSource` (remote card data), `TextRecognizer` (OCR), `Clock`.
  - `testing/`: in-memory fakes of every port and the shared contract suites, for tests only. Exported as `@cimeli/core/testing`, never imported by production code.
- **Adapter packages** for SQLite and TCGdex (OCR, camera and clock adapters need native modules or are trivial, so they live in `apps/mobile`):
  - `packages/adapters-sqlite`: the repositories over SQLite. Owns the schema and migrations, written against its own small `SqlDatabase` interface (today's `Db`), so it does not depend on a driver.
  - `packages/adapters-tcgdex`: `CatalogueSource` over the TCGdex HTTP API, with a `FetchJson` function (`(path) => Promise<unknown>`) injected.
- **Frontend = `apps/mobile`**: Expo Router routes, screens, UI components and i18n, plus a **composition root** (`src/composition/`) that holds what needs a native module (the expo-sqlite driver for `SqlDatabase`, the ML Kit `TextRecognizer`, camera) and wires drivers into adapters and adapters into use-cases at startup. The E2E build wires recorded TCGdex responses into the TCGdex adapter's injected `FetchJson` there, behind a build flag (ADR 0004); it does not use `testing/`. Screens call use-cases only.

Feature modules inside core: `catalog`, `collection` (copies, completion, binders, prefs, scan history), `recognition`.

**Atomicity:** a change that must be all-or-nothing is **one repository method**, never two calls composed in a use-case, and the SQLite adapter runs it in one transaction. Today's transactional operations become such methods: adding a copy (its result is added, incremented or duplicate, and a duplicate writes nothing unless confirmed), removing one copy, `addPick`, `removePick` and `reorderPicks` (with renumbering), `deleteBinder` (binder and slots), purging scan history, `replaceCatalogue` (which also writes `catalogSyncedAt`) and enriching sets. Adapter methods never call each other inside a transaction, because the expo driver has no nested transactions. **Catalogue detail writes are the exception:** saving a card's detail is still one repository method, but the backfill runs several at once on one connection, so its SQLite implementation writes in order without a transaction, `detailFetchedAt` last (`catalog/detail.ts`). A crash before that last write leaves the card to be fetched again when its detail was missing or older than the refresh window. Recording a scan after adding a copy is two calls and not atomic today; that is kept. If a use-case ever needs atomicity across two repositories, this record is revisited; a unit-of-work port is not added up front.

**Key-value settings:** today's `meta` table has no port of its own. `catalogSyncedAt` belongs to `CatalogueRepository`; preferences, the UI language and the Sets-tab language belong to `PrefsRepository`.

**Contract tests:** every repository and query port has one shared suite in `@cimeli/core/testing`, run against its in-memory fake and its SQLite adapter on node:sqlite. The fakes stay honest, so use-case tests stay fast without drifting from the real database. The expo driver is covered by E2E, not by these suites.

## Consequences

- Core tests run in plain Node with fakes only, no database. Adapter tests run on node:sqlite. Neither needs React Native.
- The core could move onto a server later without changing it; only adapters and the composition root change.
- Import boundaries, enforced by lint:
  - `packages/core` imports nothing outside itself;
  - `domain/` imports nothing outside `domain/`;
  - adapter packages import `@cimeli/core` (ports, types and domain rules), their own dependencies, and `@cimeli/core/testing` in test files only;
  - in `apps/mobile`, only `src/composition/` imports adapter packages; screens, routes and UI never do, and never touch SQL, `SqlDatabase` or TCGdex.
- Mapping between rows and domain objects lives in the adapters. That is more code than screens querying tables, and it is the price of keeping SQL out of the core.
- Migration happens per feature in separate PRs (see 0003), with behaviour unchanged and existing tests kept green.
