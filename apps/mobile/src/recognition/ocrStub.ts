// Simulator-only stand-in for `vision-camera-ocr-plugin` (see metro.config.js). ML Kit has no arm64-simulator
// slice, so simulator builds leave the plugin out; the Scan tab then uses the dev "type a code line" box.
export function useTextRecognitionOutput(_options: unknown) {
  return {};
}
