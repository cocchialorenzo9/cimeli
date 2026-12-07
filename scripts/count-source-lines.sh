#!/usr/bin/env bash
# ADR 0006 source-line count: additions + deletions of the current branch vs origin/main,
# excluding lockfiles, snapshots, JSON fixtures, generated files and pure renames. Tests count.
# Usage: scripts/count-source-lines.sh [base-ref]   (default: origin/main)
set -euo pipefail
base="${1:-origin/main}"
git rev-parse --verify --quiet "$base" >/dev/null || { echo "unknown base ref: $base" >&2; exit 1; }
range="$base...HEAD"

# Pure renames (R100) are skipped; renames with edits count as a full delete + add (a conservative over-count).
pure="$(git diff -M --name-status "$range" | awk -F'\t' '$1 == "R100" { print $2 "\t" $3 }')"

# --no-renames so numstat prints real paths (not "a => b") for the exclusion filters.
git diff --numstat --no-renames "$range" | awk -F'\t' -v pure="$pure" -v base="$base" '
  BEGIN { n = split(pure, p, "\n"); for (i = 1; i <= n; i++) { split(p[i], q, "\t"); if (q[1] != "") skip[q[1]] = skip[q[2]] = 1 } }
  $1 == "-" { next }                                    # binary files
  ($3 in skip) { next }                                 # both sides of a pure rename
  $3 ~ /(^|\/)(package-lock\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lockb?)$/ { next }
  $3 ~ /\.snap$/ { next }
  $3 ~ /(^|\/)src\/.*\.json$/ { next }                  # JSON fixtures under src (jaSets.json, ...)
  $3 ~ /(^|\/)(dist|build|coverage|\.expo|ios|android|generated|__generated__)\// { next }
  $3 ~ /\.generated\./ { next }
  { add += $1; del += $2 }
  END { printf "vs %s\nadditions: %d\ndeletions: %d\nsource lines: %d\n", base, add, del, add + del
        if (add + del > 200) print "-> over 200: publish a review artifact (ADR 0006)" }'
