// Signs the Android release build with our own keystore (apps/mobile/.signing/, git-ignored) instead of Expo's debug key.
// android/ is generated, so this edits its app/build.gradle on every prebuild. Without .signing/keystore.properties
// (a fresh clone, CI) it does nothing and release builds keep the debug key, so prebuild never fails.
const fs = require('fs');
const path = require('path');
const { withAppBuildGradle, withGradleProperties } = require('expo/config-plugins');

// Release builds also keep R8 minification off: with it on, the shrunk ML Kit classes crash the OCR recognizer
// (NullPointerException in createTextRecognizer) on the first scan. Revisit with keep rules if APK size matters.
function withoutMinify(config) {
  return withGradleProperties(config, (cfg) => {
    const key = 'android.enableMinifyInReleaseBuilds';
    cfg.modResults = cfg.modResults.filter((p) => !(p.type === 'property' && p.key === key));
    cfg.modResults.push({ type: 'property', key, value: 'false' });
    return cfg;
  });
}

module.exports = function withReleaseSigning(config) {
  return withoutMinify(withSigning(config));
};

function withSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    const dir = path.join(cfg.modRequest.projectRoot, '.signing');
    const props = path.join(dir, 'keystore.properties');
    if (!fs.existsSync(props) || cfg.modResults.contents.includes('cimeliRelease')) return cfg;
    const get = (k) => (fs.readFileSync(props, 'utf8').match(new RegExp(`^${k}=(.*)$`, 'm')) || [])[1];
    const store = path.join(dir, get('storeFile'));
    let g = cfg.modResults.contents;
    g = g.replace(
      /signingConfigs \{\n/,
      `signingConfigs {\n        cimeliRelease {\n            storeFile file(${JSON.stringify(store)})\n            storePassword ${JSON.stringify(get('storePassword'))}\n            keyAlias ${JSON.stringify(get('keyAlias'))}\n            keyPassword ${JSON.stringify(get('keyPassword'))}\n        }\n`,
    );
    g = g.replace(/(release \{[^}]*?)signingConfig signingConfigs\.debug/, '$1signingConfig signingConfigs.cimeliRelease');
    cfg.modResults.contents = g;
    return cfg;
  });
}
