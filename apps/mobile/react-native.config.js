// CIMELI_SIM=1: leave the OCR plugin (and ML Kit, which has no arm64-simulator slice) out of simulator builds.
module.exports = process.env.CIMELI_SIM === '1' ? { dependencies: { 'vision-camera-ocr-plugin': { platforms: { ios: null, android: null } } } } : {};
