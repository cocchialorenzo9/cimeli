# 0003. Every change goes through a squash-merged PR

**Status:** Accepted, 2026-12-07. Only the clause about the private repository on the free plan is superseded by 0007. The rule that Claude never merges or suggests merging with red checks stays in force.

## Decision

- No direct pushes to `main`. Work happens on a branch; a PR is opened against `main`.
- The repository allows **squash merge only** (merge commits and rebase merges are off) and deletes head branches after merge. The PR title becomes the commit subject on `main`, so it must read as a changelog line.
- A PR is merged only when every CI check (0004) is green. While the repository is private on the free plan, GitHub cannot enforce this, so it holds by convention and Claude never merges or suggests merging with red checks. Once the repository is public, a branch ruleset on `main` requires the CI checks and a PR.
- Every PR description follows `.github/pull_request_template.md`: Summary, Risk assessment (level Low / Medium / High, what could break, blast radius, rollback), Architecture changes, Test plan, Review (who and how it was reviewed), and a review-artifact link when 0006 requires one.
