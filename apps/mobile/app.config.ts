import type { ExpoConfig, ConfigContext } from 'expo/config';

// Static values live in app.json. This file only injects the release version (ADR 0005).
// CI sets APP_VERSION (git tag without the leading v) and APP_BUILD_NUMBER (run number);
// local builds fall back to 0.0.0-dev and build 1.
export default ({ config }: ConfigContext): ExpoConfig => {
  const buildNumber = process.env.APP_BUILD_NUMBER ?? '1';
  return {
    ...(config as ExpoConfig),
    version: process.env.APP_VERSION ?? '0.0.0-dev',
    ios: { ...config.ios, buildNumber },
    android: { ...config.android, versionCode: Number(buildNumber) },
  };
};
