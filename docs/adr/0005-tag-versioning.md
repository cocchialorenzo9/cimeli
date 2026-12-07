# 0005. Versions come from git tags

**Status:** Accepted, 2026-12-07

## Decision

- A release is an annotated tag `vX.Y.Z` (semver) on a commit of `main`, pushed by the owner (or by Claude when asked).
- The app version is not edited by hand. App config reads it at build time (`app.config.ts` reading an env var set by CI from the tag; without it, local builds use the highest annotated `vX.Y.Z` tag merged into HEAD (listed with `git for-each-ref --merged HEAD`; pre-releases and lightweight tags are ignored), and `0.0.1` with a warning if there is none, git is unavailable, or it is `0.0.0`). iOS `buildNumber` and Android `versionCode` come from the CI run number.
- A `release` workflow runs on tag push: the full CI (0004) including both E2E jobs, then creates a GitHub Release with notes generated from the squashed PR titles since the previous tag.
- Store builds and submission (EAS) are out of scope for now; the release workflow is where they will plug in.
