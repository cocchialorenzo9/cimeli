# 0002. npm-workspaces monorepo

**Status:** Accepted, 2026-12-07

## Decision

```
package.json            # private root, npm workspaces: ["apps/*", "packages/*"]
packages/core/          # backend (0001), TypeScript only, own jest + tsconfig
apps/mobile/            # frontend, Expo app
docs/adr/               # these records
.github/                # CI, PR template
```

- npm workspaces (the repo already uses npm and `package-lock.json`); one lockfile at the root.
- `apps/mobile` depends on `@cimeli/core` via the workspace; Metro resolves it through Expo's monorepo support (check the docs for the Expo SDK in `apps/mobile/package.json` before configuring, per `apps/mobile/AGENTS.md`).
- The move itself is one PR with no behaviour change. Feature extraction into core follows in later PRs.
