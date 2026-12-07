## Summary

<!-- What changes and why. The PR title becomes the squash commit on main: write it as a changelog line. -->

## Risk assessment

- **Level:** Low / Medium / High
- **What could break:**
- **Blast radius:** <!-- screens, data, users affected -->
- **Rollback:** <!-- How to revert: e.g. the squash commit; any data migration to undo -->
- **Tier set by:** reviewer subagent
- **What the automated checks would miss:** <!-- High only; otherwise delete this line -->

## Architecture changes

<!-- Modules, ports or boundaries touched (see docs/adr/). "None" if none. -->

## Test plan

<!-- Evidence, not claims: the commands you ran and the tail of their output.
Write "UI not verified on a device" when true. -->

- [ ] Unit / UI tests (`npx jest`)
- [ ] Typecheck (`npm run typecheck`)
- [ ] Lint (`npm run lint`)
- [ ] E2E Android
- [ ] E2E iOS

## Review

- Implementer: <!-- Claude subagent / human -->
- `mattpocock-skills:tdd` / `mattpocock-skills:code-review` skills invoked: yes / no
- Reviewer: <!-- second Claude subagent / human -->
- `/code-review` effort: <!-- medium / high / xhigh -->
- `/security-review` run: yes / no
- Rounds: n/3
- Reviewed commit: <!-- SHA of the last commit the reviewer read -->
- Findings: fixed _ / wrong _ / intentional _ / not worth it _ / pre-existing or deferred _
- All threads resolved: yes / no

## Review artifact

<!-- Required when the PR changes more than 200 source lines (ADR 0006, point 4): link the Claude artifact
(architecture before/after, modules touched, data flow, risk, what to look at first).
Count with `scripts/count-source-lines.sh <base>` (default origin/main): additions + deletions vs the PR's base branch, excluding lockfiles,
generated files, snapshots, JSON fixtures and pure renames; tests count. Otherwise write "Not required". -->
