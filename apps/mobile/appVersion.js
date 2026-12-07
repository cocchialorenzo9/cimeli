// @ts-check
// Plain CommonJS on purpose: Expo loads app.config.ts through Node's require, which cannot
// resolve a sibling .ts file. Types live in appVersion.d.ts.
const { execFileSync } = require('node:child_process');

const SEMVER = /^\d+\.\d+\.\d+$/;
const RELEASE_TAG = /^v(\d+\.\d+\.\d+)$/;
const FALLBACK_VERSION = '0.0.1';

/**
 * Raw `git for-each-ref` output for tags merged into HEAD, or null if git fails
 * (no .git dir, e.g. EAS upload; git missing; timeout).
 * @param {string} cwd
 * @returns {string | null}
 */
function listTags(cwd) {
  try {
    return execFileSync(
      'git',
      ['for-each-ref', '--merged', 'HEAD', '--format=%(objecttype) %(refname:short)', 'refs/tags/v*'],
      { cwd, stdio: ['ignore', 'pipe', 'ignore'], timeout: 5000, encoding: 'utf8' },
    );
  } catch {
    return null;
  }
}

/**
 * Highest annotated `vX.Y.Z` tag (numeric semver order) in raw for-each-ref output.
 * Lightweight tags and pre-releases such as v1.5.0-rc1 are ignored.
 * @param {string} raw
 * @returns {string | null} version without the v
 */
function pickNearestRelease(raw) {
  /** @type {number[] | null} */
  let best = null;
  let bestVersion = null;
  for (const line of raw.split('\n')) {
    const [type, name] = line.trim().split(' ');
    const m = type === 'tag' && name ? RELEASE_TAG.exec(name) : null;
    if (!m) continue;
    const parts = m[1].split('.').map(Number);
    if (!best || compare(parts, best) > 0) {
      best = parts;
      bestVersion = m[1];
    }
  }
  return bestVersion;
}

/**
 * @param {number[]} a
 * @param {number[]} b
 */
function compare(a, b) {
  return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
}

/**
 * Resolves the app version (ADR 0005).
 * - APP_VERSION set: must be X.Y.Z, else throws.
 * - Unset: the highest annotated vX.Y.Z tag merged into HEAD (from raw for-each-ref output).
 * - No usable tag, git failure, or 0.0.0: 0.0.1 (iOS needs a numeric, non-zero version), with a warning.
 * @param {Record<string, string | undefined>} env
 * @param {() => string | null} readTags
 * @param {(msg: string) => void} [warn]
 * @returns {string}
 */
function resolveAppVersion(env, readTags, warn = console.warn) {
  const raw = env.APP_VERSION;
  if (raw !== undefined) {
    if (!SEMVER.test(raw)) {
      throw new Error(`APP_VERSION must match X.Y.Z, got "${raw}"`);
    }
    return raw;
  }
  /** @type {string | null} */
  let out = null;
  try {
    out = readTags();
  } catch {
    out = null;
  }
  if (out === null) {
    warn(`app version: git unavailable, using ${FALLBACK_VERSION}`);
    return FALLBACK_VERSION;
  }
  const version = pickNearestRelease(out);
  if (!version || version === '0.0.0') {
    warn(`app version: no release tag (annotated vX.Y.Z) reachable from HEAD, using ${FALLBACK_VERSION}`);
    return FALLBACK_VERSION;
  }
  return version;
}

module.exports = { resolveAppVersion, pickNearestRelease, listTags };
