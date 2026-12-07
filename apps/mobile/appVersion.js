// Plain CommonJS on purpose: Expo loads app.config.ts through Node's require, which cannot
// resolve a sibling .ts file. Types live in appVersion.d.ts.
const SEMVER = /^\d+\.\d+\.\d+$/;
const FALLBACK_VERSION = '0.0.1';

/**
 * Resolves the app version (ADR 0005).
 * - APP_VERSION set: must be X.Y.Z, else throws.
 * - Unset: the nearest reachable `vX.Y.Z` tag (via describeTag), without the v.
 * - No usable tag, git failure, or 0.0.0: 0.0.1 (iOS needs a numeric, non-zero version).
 */
function resolveAppVersion(env, describeTag) {
  const raw = env.APP_VERSION;
  if (raw !== undefined) {
    if (!SEMVER.test(raw)) {
      throw new Error(`APP_VERSION must match X.Y.Z, got "${raw}"`);
    }
    return raw;
  }
  let tag = null;
  try {
    tag = describeTag();
  } catch {
    tag = null;
  }
  const version = tag ? tag.trim().replace(/^v/, '') : '';
  if (!SEMVER.test(version) || version === '0.0.0') return FALLBACK_VERSION;
  return version;
}

module.exports = { resolveAppVersion };
