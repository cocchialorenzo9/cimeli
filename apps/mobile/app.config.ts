import type { ExpoConfig, ConfigContext } from 'expo/config';

// Static values live in app.json. This file only injects the release version (ADR 0005).
// CI sets APP_VERSION (git tag without the leading v, must be X.Y.Z) and APP_BUILD_NUMBER
// (run number, positive integer). Local builds keep app.json's version and use build 1.
// 0.0.0-dev is not used because iOS CFBundleShortVersionString must be numeric.
export default ({ config }: ConfigContext): ExpoConfig => {
  const rawVersion = process.env.APP_VERSION;
  if (rawVersion !== undefined && !/^\d+\.\d+\.\d+$/.test(rawVersion)) {
    throw new Error(`APP_VERSION must match X.Y.Z, got "${rawVersion}"`);
  }
  const buildNumber = parseInt(process.env.APP_BUILD_NUMBER ?? '1', 10);
  if (!Number.isInteger(buildNumber) || buildNumber < 1) {
    throw new Error(`APP_BUILD_NUMBER must be a positive integer, got "${process.env.APP_BUILD_NUMBER}"`);
  }
  return {
    ...(config as ExpoConfig),
    version: rawVersion ?? config.version,
    ios: { ...config.ios, buildNumber: String(buildNumber) },
    android: { ...config.android, versionCode: buildNumber },
  };
};
