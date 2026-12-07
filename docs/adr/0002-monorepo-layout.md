# 0002. npm-workspaces monorepo

**Status:** Accepted, 2026-12-07. Amended in place the same day, before merge: adapter packages added (see 0001), plus the move PR's lockfile, CI and smoke-test tasks.

## Decision

```
package.json                # private root, npm workspaces: ["apps/*", "packages/*"]
packages/core/              # @cimeli/core: domain, use-cases, ports, in-memory fakes (0001); no runtime deps
packages/adapters-sqlite/   # @cimeli/adapters-sqlite: repositories, schema, migrations over SqlDatabase
packages/adapters-tcgdex/   # @cimeli/adapters-tcgdex: CatalogueSource over HTTP
apps/mobile/                # frontend, Expo app, native drivers, composition root
docs/adr/                   # these records
.github/                    # CI, PR template, review-notes template
```

- npm workspaces (the repo already uses npm). One lockfile at the root: the move PR replaces `apps/mobile/package-lock.json`, keeps the `patch-package` postinstall working (`patches/expo-dev-launcher+58.1.0.patch`), and changes `ci.yml` to run typecheck, lint and tests for every workspace (today it runs only in `apps/mobile`) and to use the root lockfile as the npm cache path. `release.yml` only calls `ci.yml`.
- Each package is TypeScript with its own `tsconfig` and Jest config. Packages depend on each other through the workspace (`@cimeli/core` as a dependency of each adapter and of the app), never by relative path.
- `apps/mobile` depends on all three packages; Metro resolves them through Expo's monorepo support (check the docs for the Expo SDK in `apps/mobile/package.json` before configuring, per `apps/mobile/AGENTS.md`).
- `@cimeli/core/testing` is a subpath export, so `packages/core` has an `exports` map. The move PR proves that Metro, Jest and `tsc` all resolve it with a trivial import.
- The move itself is one PR with no behaviour change: each new package ships an `index.ts` and a smoke test, so `tsc` and Jest pass on it. Extraction of each feature into core and adapters follows in later PRs.
