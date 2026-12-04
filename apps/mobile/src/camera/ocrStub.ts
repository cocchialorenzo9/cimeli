// Simulator-only stand-in for `vision-camera-ocr-plugin` (see metro.config.js). ML Kit has no arm64-simulator
// slice, so simulator builds leave the plugin out; camera/index.ts sees IS_OCR_STUB and loads the no-camera adapter.
export const IS_OCR_STUB = true;
export function useTextRecognitionOutput(_options: unknown) {
  return {};
}
