# 0002. npm-workspaces monorepo

**Status:** Accepted, 2026-12-07

## Decision

```
package.json                # private root, npm workspaces: ["apps/*", "packages/*"]
packages/core/              # @cimeli/core: domain, use-cases, ports, in-memory fakes (0001); no runtime deps
packages/adapters-sqlite/   # @cimeli/adapters-sqlite: repositories, schema, migrations over SqlDatabase
packages/adapters-tcgdex/   # @cimeli/adapters-tcgdex: CatalogueSource over HTTP
apps/mobile/                # frontend, Expo app, native drivers, composition root
docs/adr/                   # these records
.github/                    # CI, PR template
```

- npm workspaces (the repo already uses npm and `package-lock.json`); one lockfile at the root.
- Each package is TypeScript with its own `tsconfig` and Jest config. Packages depend on each other through the workspace (`@cimeli/core` as a dependency of each adapter and of the app), never by relative path.
- `apps/mobile` depends on all three packages; Metro resolves them through Expo's monorepo support (check the docs for the Expo SDK in `apps/mobile/package.json` before configuring, per `apps/mobile/AGENTS.md`).
- The move itself is one PR with no behaviour change: packages are created, mostly empty. Extraction of each feature into core and adapters follows in later PRs.
