## Design System
Read DESIGN.md before visual or UI work: it defines the fonts, colors, spacing, and
aesthetic direction. Ask the user before departing from it. When reviewing or QA-ing
UI, flag code that doesn't match DESIGN.md.

## Workflow
Rules from docs/adr/0003 and 0006. Follow them in every session.
- Never push to `main`. Work on a branch, open a PR, squash merge only. The PR title is a changelog line.
- Implementation is done only by a Sonnet 5.5 subagent (model `claude-sonnet-5-5`), never by the main session. If the mattpocock-skills plugin is available, it runs `/implement` with the ADR or design doc as the PRD. If not, it implements directly from the same doc and the Review notes comment says so.
- Before the PR is opened, a second, separate Sonnet 5.5 subagent runs `/code-review` on the diff against `main`. Fix its findings or explain in the Review notes comment why not, and record the result in its Review section.
- The PR description is exactly 3 bullets (`.github/pull_request_template.md`); it becomes the squash commit body. Rules: docs/adr/0003.
- Claude creates the Review notes comment right after opening the PR, then finds it by its marker (`<!-- review-notes -->`) and edits it in place, never posting a second one.
- Every PR has a "Review notes" comment (`.github/review-notes-template.md`) with the risk assessment (level, what could break, blast radius, rollback), test evidence, review result and the artifact link.
- More than 200 source lines changed (run `scripts/count-source-lines.sh`, which counts vs origin/main; additions plus deletions, excluding lockfiles, generated files, snapshots, JSON fixtures, pure renames; tests count): publish a Claude artifact for the human reviewer and link it in the Review notes comment.
- Never merge, and never suggest merging, while any check is red.
- Versions come only from `vX.Y.Z` git tags on `main`. Never edit the app version by hand.

## Architecture
See `docs/adr/` (read the relevant ADR before structural changes). Target state (ADR 0001): `packages/core` is plain TypeScript with no runtime dependencies (`domain/`, `application/` use-cases, `ports/` with repository interfaces, `testing/` fakes). SQLite and TCGdex are external systems implemented by adapter packages (`packages/adapters-sqlite`, `packages/adapters-tcgdex`). The frontend is `apps/mobile` (routes, screens, UI, native drivers, one composition root) and calls use-cases only, never SQL, `Db`/`SqlDatabase` or TCGdex. The code is migrating there feature by feature, so `src/screens` still imports `db/` and `dex/` today. Do not add new direct imports of them from UI code when a use-case could own it.
