#!/usr/bin/env bash
# ADR 0006 source-line count: additions + deletions of the current branch vs origin/main,
# excluding lockfiles, snapshots, JSON fixtures, generated files and pure renames. Tests count.
# Usage: scripts/count-source-lines.sh [base-ref]   (default: origin/main)
set -euo pipefail
base="${1:-origin/main}"
git rev-parse --verify --quiet "$base" >/dev/null || { echo "unknown base ref: $base" >&2; exit 1; }

# -M: renames are detected, so a pure rename shows 0/0 and a rename with edits counts only the edits.
git diff --numstat -M "$base"...HEAD | awk -F'\t' '
  $1 == "-" { next }                                    # binary files
  $3 ~ /(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?)$/ { next }
  $3 ~ /\.snap$/ { next }
  $3 ~ /(^|\/)src\/.*\.json$/ { next }                  # JSON fixtures under src (jaSets.json, ...)
  $3 ~ /(^|\/)(dist|build|coverage|\.expo|ios|android|generated|__generated__)\// { next }
  $3 ~ /\.generated\./ { next }
  { add += $1; del += $2 }
  END { printf "additions: %d\ndeletions: %d\nsource lines: %d\n", add, del, add + del
        if (add + del > 200) print "-> over 200: publish a review artifact (ADR 0006)" }'
