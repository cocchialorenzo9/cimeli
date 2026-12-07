<!-- review-notes -->
## Review notes

### Summary

<!-- What changes and why, in detail. The PR description is only 3 bullets; everything else is here. -->

### Risk assessment

- **Level:** Low / Medium / High
- **What could break:**
- **Blast radius:** <!-- screens, data, users affected -->
- **Rollback:** <!-- e.g. revert the squash commit; any data migration to undo -->

### Architecture changes

<!-- Modules, ports or boundaries touched (see docs/adr/). "None" if none. -->

### Test plan

- [ ] Unit / UI tests (`npx jest`)
- [ ] Typecheck (`npm run typecheck`)
- [ ] Lint (`npm run lint`)
- [ ] E2E Android
- [ ] E2E iOS

### Review

- Implementer: <!-- Claude subagent / human -->
- Reviewer: <!-- second Claude subagent running /code-review, and/or human; findings fixed or answered -->
- `/implement` used: yes / no

### Review artifact

<!-- Required when the PR changes more than 200 source lines (ADR 0006, point 4): link the Claude artifact
(architecture before/after, modules touched, data flow, risk, what to look at first).
Count with `scripts/count-source-lines.sh`: additions + deletions vs origin/main, excluding lockfiles,
generated files, snapshots, JSON fixtures and pure renames; tests count. Otherwise write "Not required". -->
