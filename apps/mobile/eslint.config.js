// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', '.expo/*', 'ios/*', 'android/*', 'patches/*'],
  },
  {
    files: [
      'src/ui/ReorderList.tsx',
      'src/ui/ProgressHandle.tsx',
      'src/ui/PocketPage.tsx',
      'src/scan/ScanScreen.tsx',
      'src/scan/ConfirmSheet.tsx',
      'src/recognition/OcrRecognizer.ts',
    ],
    // These two rules come from the React Compiler ruleset in eslint-plugin-react-hooks 7.
    // The app does not use the React Compiler, and its gesture code (PanResponder in
    // ReorderList, ProgressHandle, PocketPage) deliberately keeps live values in refs that
    // are read from handlers created during render, and the camera and sheet code sync
    // state from effects. Rewriting those is a behaviour risk outside the scope of CI setup.
    // Revisit when adopting the React Compiler.
    rules: {
      'react-hooks/refs': 'off',
      'react-hooks/set-state-in-effect': 'off',
    },
  },
  // TODO(ADR 0001): enforce the core/frontend import boundary once the core
  // package is extracted (docs/adr/0001-core-package-hexagonal.md). Screens
  // import db/, dex/ and catalog/ modules directly today, so this cannot be on
  // yet. Target rule, to enable per feature as each migration PR lands:
  //
  // {
  //   files: ['src/screens/**', 'src/app/**', 'src/ui/**'],
  //   rules: {
  //     'no-restricted-imports': ['error', {
  //       patterns: [
  //         { group: ['**/db/*', '**/adapters/*'], message: 'UI must call use-cases, not SQL or adapters (ADR 0001).' },
  //         { group: ['**/catalog/tcgdex'], message: 'UI must not talk to TCGdex directly (ADR 0001).' },
  //       ],
  //     }],
  //   },
  // },
]);
