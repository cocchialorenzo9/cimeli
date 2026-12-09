# 0006. How Claude implements, reviews and opens PRs

**Status:** Accepted, 2026-12-07. Amended in place the same day, before merge: points 1–4 changed to refer to the Review notes comment, not the PR description (see 0003). Points 1–2 superseded by 0007.

## Decision

When Claude works on this repository:

1. **Implementation is done only by a subagent running Sonnet 5.5** (model `claude-sonnet-5-5`), never by the main session directly. If the `mattpocock-skills` plugin is available, the subagent runs Matt Pocock's `/implement` skill with the relevant ADR(s) or design doc as the PRD. If it is not available, the subagent implements directly from the same ADR/PRD, and the Review notes comment says the skill was not available.
2. **Review by a second, separate Sonnet 5.5 subagent** running the `/code-review` skill on the branch's diff against `main`. The implementer fixes the findings or the Review notes comment explains why a finding is not fixed. The review result goes into the Review notes comment.
3. **Risk assessment** in every PR's Review notes comment (template in 0003): level, what could break, blast radius, rollback.
4. **Review artifact for large changes:** when the PR changes **more than 200 source lines**, Claude publishes a Claude artifact for the human reviewer (architecture before/after, modules and ports touched, data flow, risk, what to look at first) and links it in the Review notes comment. The link may stop working in the future; that is accepted.
   - Source lines = additions + deletions, excluding lockfiles, generated files, snapshots, JSON fixtures (e.g. `jaSets.json`, catalogue fixtures) and pure renames. Tests count.
5. No GitHub Action runs Claude; reviews happen in Claude sessions only, so outside contributors cannot spend the owner's usage.
6. Claude never merges a PR and never suggests merging while checks are red.
