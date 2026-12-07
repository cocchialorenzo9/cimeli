# 0007. Layered review pipeline

**Status:** Accepted, 2026-12-07. Updates 0004's PR trigger (any base branch). Supersedes 0006 points 1 and 2 and extends 0003's Review notes template. 0006 points 3–6 stand. Supersedes only 0003's clause about the private repository on the free plan (the repository is public, so a `main` ruleset can apply). 0003's rule that Claude never merges or suggests merging with red checks stays in force. Amended 2026-12-07: "the PR's Review section", "Test plan" and "the PR says" now mean the Review notes comment (see 0003); no decision changed.

## Context

Most code here is written by agents. "Did a human read every line?" is a poor proxy for "what could go wrong, and which check (automated or human) is the right one to catch it?". Modeled on Anthropic's write-up "How the Claude Code team does code review" (claude.dev, Oct 2026): many cheap automated layers, human attention spent where the risk is, review that converges, and repeated findings fixed at the source.

The repository is public, owned by a single person (the **owner**), who is the only human reviewer. GitHub cannot require a PR author to approve their own PR, so "a human approves" means "the owner merges"; Claude never merges.

## Decision

### Layer 1: verified before anyone else looks (implementer)

1. The implementer is a Sonnet 5.5 subagent (`claude-sonnet-5-5`). It runs unattended, so it never asks a question; where something is unspecified it decides and says so in the Review notes comment. Steps:
   - Invoke `mattpocock-skills:tdd` through the Skill tool with the ADR or design doc as the spec, working at agreed seams, running typecheck and single test files regularly and the full suite once at the end. TDD applies only where there is a seam to test, so not to docs, config or CI changes. The orchestrator (the main session) states the seams in the implementer's prompt; if it does not, the implementer picks them and lists them in the Review notes comment.
   - Commit the work to the current branch, because `code-review` diffs `<base>...HEAD`.
   - Invoke `mattpocock-skills:code-review` (Standards + Spec axes) with explicit args: the base ref (`origin/main`, or the parent branch of a stacked PR) and the path of the ADR or design doc that serves as the spec.
   - Fix what it finds and commit again.
   - If the plugin or the Skill tool is unavailable, do the same steps directly and say which in the Review notes comment.

   These steps cover what `mattpocock-skills:implement` does. That skill stays user-invoke-only, so the subagent does not use it unless the owner invokes it.
2. **Evidence, not claims.** The implementer reports the commands it ran and the tail of their output (tests, typecheck, lint). The Review notes comment's Test plan carries that evidence. A UI change is checked against DESIGN.md; if the app could not be run, the Review notes comment says "UI not verified on a device" instead of implying it was.
3. The implementer runs `/simplify` on its diff before handing back, then re-runs typecheck, lint and tests and reports that run's output tails, so the evidence matches the final code.

### Layer 2: AI review in a fresh context (reviewer)

4. A second, separate Sonnet 5.5 subagent reviews. It reads `REVIEW.md` first, then runs:
   - the built-in `/code-review` (bug hunting; distinct from the implementer's `mattpocock-skills:code-review`, which checks standards and spec) on the PR's diff against its base branch, at an effort set by the risk tier: Low → `medium`, Medium → `high`, High → `xhigh`;
   - `/security-review`.
5. The reviewer, not the implementer, sets the **risk tier** from the change (paths touched, size, what it can break), using the tier rules below and the always-High paths in `REVIEW.md`. The tier decides the effort level above and the human step in layer 4.
6. Every finding is tagged **Important**, **Nit** or **Pre-existing** (a bug the PR did not introduce, so it does not read as the author's fault) and cites file and line as evidence.

### Layer 3: findings live on the PR and must be answered

7. The PR is opened as a **draft**. The reviewer's findings (bug and security) are posted as one PR review with inline comments, each with its tag, ending with the Claude Code footer. A finding that cannot be anchored to a line goes in the review body. `docs/agents/pr-review.md` has the `gh api` recipes for environments that refuse `gh pr` and GraphQL.
8. **Every finding is answered**: fixed (reply with the fixing commit) or resolved with a one-line reason (wrong, intentional, not worth it). Then the thread is resolved. A PR with an open Important or security thread does not leave draft; that is by convention. Merging is enforced by the `main` ruleset (required `checks`, resolved conversations, up-to-date branch, squash only), which the owner creates; until it exists, by convention. The ruleset does not govern leaving draft.
9. Only when CI is green and every thread is resolved is the PR marked ready for review.

### Convergence

10. At most **three review rounds** per PR. Round 1 reviews the full diff against the PR's base branch (`main`, or the parent branch of a stacked PR); rounds 2 and 3 review only the diff since the last reviewed commit.
11. The reviewer never repeats a finding already posted on the PR, and reports the **class** of a bug (with every instance it found) so the fix covers all of them, not one line.
12. If Important findings remain after round 3, stop: the Review notes comment says so and asks the owner to reconsider the approach rather than run a fourth round.

### Layer 4: human attention scaled by risk

| Tier | Typical change | What the owner does before merging |
|------|----------------|------------------------------------|
| Low | Docs, copy, tests only, additive changes behind a flag | Checks are green and threads resolved; no reading required |
| Medium | Ordinary feature and UI changes | Reads the summary, risk assessment and review artifact (if any); skims the diff |
| High | Always-High paths in `REVIEW.md`; anything that can lose or corrupt the user's collection data; CI, release and versioning | Reviews the diff line by line. The Review notes comment states what the automated checks would miss |

- Start strict: when in doubt, the higher tier. Loosen only with evidence (rounds, reverts).
- An agent's review never counts as the owner's. An owner's go-ahead covers the commit it was given on: if Claude pushes afterwards, the Review notes comment says so and the owner looks again.
- Whoever prompted the change owns it, whoever typed it.

### Fix repeated findings at the source

13. When the reviewer flags the same kind of thing twice across PRs, the fix goes into `REVIEW.md`, a lint rule, `CLAUDE.md` or a skill, in a follow-up PR. The reviewer also flags changes that make a line of `CLAUDE.md` or an ADR out of date.

### Measure

14. The Review notes comment (created right after the PR opens, found by its marker and edited in place) has a Review section, with fields in `.github/review-notes-template.md`, that records: tier, effort level, rounds run, and the outcome of every finding as counts: fixed / wrong / intentional / not worth it / pre-existing or deferred, plus the reviewed commit. Wrong + not worth it is the noise measure used to tune `REVIEW.md`. Reverts of merged PRs are the guardrail.

### Skill configuration

15. The `mattpocock-skills` engineering skills read `docs/agents/`: issue tracker = this repo's GitHub Issues (through `gh api`, since some Claude environments refuse `gh issue`), PRs as a request surface = no, default triage labels, single-context domain docs (`CONTEXT.md` + `docs/adr/`). `CLAUDE.md` carries the matching `## Agent skills` block.

## Not yet (later decisions)

- Computing the tier with a script in CI and CODEOWNERS on the always-High paths.
- Enabling the ADR 0001 import-boundary lint rule.
- An on-PR reviewer running in GitHub Actions (0006 point 5 still applies).
- Staged releases (TestFlight, Play internal track), over-the-air rollback, crash reporting, and an eval set built from reverted PRs.

## Consequences

- Review happens mostly before the owner looks, and the owner's time goes to Medium and High changes.
- Draft PRs with inline threads leave a record of every finding and how it was answered.
- More tokens per PR (two review skills plus security review), bounded by the three-round cap.
