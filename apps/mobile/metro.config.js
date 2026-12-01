const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// CIMELI_SIM=1: simulator build without the OCR plugin (ML Kit has no arm64-simulator slice).
if (process.env.CIMELI_SIM === '1') {
  const upstream = config.resolver.resolveRequest;
  config.resolver.resolveRequest = (context, moduleName, platform) => {
    if (moduleName === 'vision-camera-ocr-plugin') return { type: 'sourceFile', filePath: path.join(__dirname, 'src/recognition/ocrStub.ts') };
    return (upstream ?? context.resolveRequest)(context, moduleName, platform);
  };
}

module.exports = config;
