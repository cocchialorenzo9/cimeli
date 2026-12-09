# Architecture decision records

One file per decision, numbered in order. A record is never rewritten once accepted: a later record supersedes it and says so.

| # | Decision | Status |
|---|----------|--------|
| [0001](0001-core-package-hexagonal.md) | Backend = an on-device core package (domain, use-cases, ports) with adapters outside it; frontend = the Expo app | Accepted 2026-12-07 |
| [0002](0002-monorepo-layout.md) | npm-workspaces monorepo: `packages/core`, adapter packages and `apps/mobile` | Accepted 2026-12-07 |
| [0003](0003-pr-squash-workflow.md) | Every change goes through a PR, squash-merged | Accepted 2026-12-07. Amended in place the same day, before merge: description/comment split. Only the private-repository clause superseded by 0007; red-checks rule stands |
| [0004](0004-ci-and-e2e.md) | CI: unit + UI tests, typecheck, lint, Maestro E2E on Android and iOS | Accepted 2026-12-07; CI trigger widened to PRs into any base branch by 0007 |
| [0005](0005-tag-versioning.md) | Versions come from git tags `vX.Y.Z` | Accepted 2026-12-07 |
| [0006](0006-claude-workflow.md) | Claude implements with a Sonnet 5.5 subagent, reviews with a second one, assesses risk, and publishes a review artifact for large PRs | Accepted 2026-12-07. Amended in place the same day, before merge: points 1–4 changed to the Review notes comment. Points 1–2 superseded by 0007 |
| [0007](0007-review-pipeline.md) | Layered review pipeline: evidence, reviewer subagent with risk tiers, draft PRs with answered threads, 3-round cap | Accepted 2026-12-07 |
