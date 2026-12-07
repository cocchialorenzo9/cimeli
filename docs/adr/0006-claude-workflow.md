# 0006. How Claude implements, reviews and opens PRs

**Status:** Accepted, 2026-12-07. Points 1–2 superseded by 0007.

## Decision

When Claude works on this repository:

1. **Implementation is done only by a subagent running Sonnet 5.5** (model `claude-sonnet-5-5`), never by the main session directly. If the `mattpocock-skills` plugin is available, the subagent runs Matt Pocock's `/implement` skill with the relevant ADR(s) or design doc as the PRD. If it is not available, the subagent implements directly from the same ADR/PRD, and the PR says the skill was not available.
2. **Review by a second, separate Sonnet 5.5 subagent** running the `/code-review` skill on the branch's diff against `main`. The implementer fixes the findings or the PR explains why a finding is not fixed. The review result goes into the PR's Review section.
3. **Risk assessment** in every PR description (template in 0003): level, what could break, blast radius, rollback.
4. **Review artifact for large changes:** when the PR changes **more than 200 source lines**, Claude publishes a Claude artifact for the human reviewer (architecture before/after, modules and ports touched, data flow, risk, what to look at first) and links it in the PR description. The link may stop working in the future; that is accepted.
   - Source lines = additions + deletions, excluding lockfiles, generated files, snapshots, JSON fixtures (e.g. `jaSets.json`, catalogue fixtures) and pure renames. Tests count.
5. No GitHub Action runs Claude; reviews happen in Claude sessions only, so outside contributors cannot spend the owner's usage.
6. Claude never merges a PR and never suggests merging while checks are red.
