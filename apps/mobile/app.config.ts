import type { ExpoConfig, ConfigContext } from 'expo/config';
import { resolveAppVersion, listTags } from './appVersion';

// Static values live in app.json. This file only injects the release version (ADR 0005).
// CI sets APP_VERSION (git tag without the leading v, must be X.Y.Z) and APP_BUILD_NUMBER
// (run number, positive integer). Without APP_VERSION the version is the highest annotated
// vX.Y.Z git tag merged into HEAD (pre-release and lightweight tags ignored); with no such tag,
// no git, or 0.0.0 it is 0.0.1 (with a warning). Build number defaults to 1.
// 0.0.0-dev is not used because iOS CFBundleShortVersionString must be numeric.
export default ({ config }: ConfigContext): ExpoConfig => {
  const version = resolveAppVersion(process.env, () => listTags(__dirname));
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
