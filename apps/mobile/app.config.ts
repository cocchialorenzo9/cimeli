import { execFileSync } from 'node:child_process';
import type { ExpoConfig, ConfigContext } from 'expo/config';
import { resolveAppVersion } from './appVersion';

// Static values live in app.json. This file only injects the release version (ADR 0005).
// CI sets APP_VERSION (git tag without the leading v, must be X.Y.Z) and APP_BUILD_NUMBER
// (run number, positive integer). Without APP_VERSION the version is the nearest reachable
// vX.Y.Z git tag; with no tag, no git, or 0.0.0 it is 0.0.1. Build number defaults to 1.
// 0.0.0-dev is not used because iOS CFBundleShortVersionString must be numeric.
function describeNearestTag(): string | null {
  try {
    return execFileSync('git', ['describe', '--tags', '--abbrev=0', '--match', 'v[0-9]*.[0-9]*.[0-9]*'], {
      cwd: __dirname,
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 5000,
      encoding: 'utf8',
    });
  } catch {
    return null; // no .git (EAS upload), shallow clone without tags, git missing
  }
}

export default ({ config }: ConfigContext): ExpoConfig => {
  const version = resolveAppVersion(process.env, describeNearestTag);
  const buildNumber = parseInt(process.env.APP_BUILD_NUMBER ?? '1', 10);
  if (!Number.isInteger(buildNumber) || buildNumber < 1) {
    throw new Error(`APP_BUILD_NUMBER must be a positive integer, got "${process.env.APP_BUILD_NUMBER}"`);
  }
  return {
    ...(config as ExpoConfig),
    version,
    ios: { ...config.ios, buildNumber: String(buildNumber) },
    android: { ...config.android, versionCode: buildNumber },
  };
};
