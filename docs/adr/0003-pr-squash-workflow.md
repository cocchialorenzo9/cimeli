# 0003. Every change goes through a squash-merged PR

**Status:** Accepted, 2026-12-07. Amended in place the same day, before merge: the PR description is 3 bullets that become the squash commit body; the other sections moved to a "Review notes" comment. Only the clause about the private repository on the free plan is superseded by 0007. The rule that Claude never merges or suggests merging with red checks stays in force.

## Decision

- No direct pushes to `main`. Work happens on a branch; a PR is opened against `main`.
- The repository allows **squash merge only** (merge commits and rebase merges are off) and deletes head branches after merge. The PR title becomes the commit subject on `main`, so it must read as a changelog line.
- A PR is merged only when every CI check (0004) is green. While the repository is private on the free plan, GitHub cannot enforce this, so it holds by convention and Claude never merges or suggests merging with red checks. Once the repository is public, a branch ruleset on `main` requires the CI checks and a PR.
- The PR description is exactly 3 bullets (`.github/pull_request_template.md`) and becomes the squash commit body on `main` (repo setting: Default commit message = "Pull request title and description"). Nothing else goes in it: no headings, no HTML comments.
  - Exactly 3 `- ` lines, one line each, under about 100 characters. Each says what changed, not how. No metrics, risk, links or PR numbers.
  - The Claude attribution footer goes only on the Review notes comment, never in the description.
  - The squash body relies on the repo setting "Default commit message = Pull request title and description". Until the owner has set it, the owner pastes the 3 bullets into the merge dialog's extended description.
- Every PR also has one "Review notes" comment (`.github/review-notes-template.md`), starting with the marker line `<!-- review-notes -->` and titled `## Review notes`, which Claude creates and keeps updated. It holds: Summary detail, Risk assessment (level Low / Medium / High, what could break, blast radius, rollback), Architecture changes, Test plan, Review (who and how it was reviewed), and a review-artifact link when 0006 requires one.
