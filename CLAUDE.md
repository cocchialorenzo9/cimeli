## Design System
Read DESIGN.md before visual or UI work: it defines the fonts, colors, spacing, and
aesthetic direction. Ask the user before departing from it. When reviewing or QA-ing
UI, flag code that doesn't match DESIGN.md.

## Workflow
Rules from docs/adr/0003, 0006 (points 3–6) and 0007. Follow them in every session.
- Never push to `main`. Work on a branch, open a PR, squash merge only. The PR title is a changelog line.
- Implementation is done only by a Sonnet 5.5 subagent (model `claude-sonnet-5-5`), never by the main session, and it never asks questions (ADR 0007 point 1). It invokes `mattpocock-skills:tdd` through the Skill tool with the ADR or design doc as the spec (only where there is a seam to test, so not for docs, config or CI), commits, invokes `mattpocock-skills:code-review` with the base ref and spec path as args, fixes findings and commits again. The main session states the TDD seams in the prompt; if it doesn't, the implementer picks them and lists them in the Review notes comment. If the plugin or the Skill tool is unavailable, it does the same steps directly and the Review notes comment says which. `mattpocock-skills:implement` is user-invoke-only: use it only when the owner invokes it.
- Evidence, not claims: the implementer reports the commands it ran and the tail of their output, and runs `/simplify` before handing back, then re-runs typecheck, lint and tests and reports that run's tails (the evidence must match the final code). If a UI change was not run on a device, the Review notes comment says "UI not verified on a device".
- A second, separate Sonnet 5.5 subagent reviews. It reads `REVIEW.md`, sets the risk tier, runs `/code-review` at the effort for that tier (Low `medium`, Medium `high`, High `xhigh`) and `/security-review`.
- Open the PR as a draft. Post findings as inline threads (REST recipes: `docs/agents/pr-review.md`). Answer every thread (fixed, or a one-line reason) and resolve it. Mark ready only when checks are green and all threads are resolved.
- At most 3 review rounds. After round 3 with Important findings left, stop and ask the owner to reconsider.
- The PR description is exactly 3 bullets (`.github/pull_request_template.md`); it becomes the squash commit body, and the attribution footer goes only on comments, never in the description. Rules and REST recipes: `docs/agents/pr-review.md`.
- Claude creates the Review notes comment right after opening the PR, then finds it by its marker (`<!-- review-notes -->`) and edits it in place, never posting a second one.
- Every PR has a "Review notes" comment (`.github/review-notes-template.md`) with the risk assessment (level, what could break, blast radius, rollback), test evidence, review metrics (tier, effort, rounds, finding counts) and the artifact link.
- More than 200 source lines changed (run `scripts/count-source-lines.sh <base>`, which counts vs the PR's base branch, default origin/main; additions plus deletions, excluding lockfiles, generated files, snapshots, JSON fixtures, pure renames; tests count): publish a Claude artifact for the human reviewer and link it in the Review notes comment.
- Never merge, and never suggest merging, while any check is red.
- Versions come only from `vX.Y.Z` git tags on `main`. Never edit the app version by hand.

## Architecture
See `docs/adr/` (read the relevant ADR before structural changes). Target state (ADR 0001): `packages/core` is plain TypeScript with no runtime dependencies (`domain/`, `application/` use-cases, `ports/` with repository interfaces, `testing/` fakes). SQLite and TCGdex are external systems implemented by adapter packages (`packages/adapters-sqlite`, `packages/adapters-tcgdex`). The frontend is `apps/mobile` (routes, screens, UI, native drivers, one composition root) and calls use-cases only, never SQL, `Db`/`SqlDatabase` or TCGdex. The code is migrating there feature by feature, so `src/screens` still imports `db/` and `dex/` today. Do not add new direct imports of them from UI code when a use-case could own it.

## Agent skills

### Issue tracker
GitHub Issues of `cocchialorenzo9/cimeli`, through `gh api`. See `docs/agents/issue-tracker.md`.

### PR review
Draft PRs, inline threads, resolving, marking ready, check status, through `gh api`. See `docs/agents/pr-review.md`, which also has the rules for the 3-bullet PR description and the Review notes comment.

### Triage labels
Default five labels. See `docs/agents/triage-labels.md`.

### Domain docs
Single-context: `CONTEXT.md` plus `docs/adr/`. See `docs/agents/domain.md`.
