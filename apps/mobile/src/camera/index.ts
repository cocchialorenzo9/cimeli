// The camera module's public face. The composition root calls selectCardCamera() and hands the result to
// <CardCameraProvider>. Nothing else in the app imports from this folder, and nothing in here is imported by Core.
import { Platform } from 'react-native';
import type { UseCardCamera } from '../core/ports/CardCamera';

let chosen: UseCardCamera | null = null;

/**
 * The one check that decides which adapter this build uses. It runs once, on first use, and the result is cached, so the
 * hook never changes. It is lazy on purpose: the OCR plugin's native side is not registered yet when the app's root
 * module loads, and the Android adapter pulls in react-native-worklets, which iOS builds need not carry.
 */
function resolveAdapter(): UseCardCamera {
  if (chosen) return chosen;
  const plugin = require('vision-camera-ocr-plugin') as { IS_OCR_STUB?: boolean };
  if (plugin.IS_OCR_STUB) chosen = (require('./noCamera') as typeof import('./noCamera')).useNoCamera; // simulator build without the OCR plugin
  else if (Platform.OS === 'android') chosen = (require('./ocrFrames') as typeof import('./ocrFrames')).useVisionCameraFrames; // the plugin's own output is rejected on Android
  else chosen = (require('./visionCameraOutput') as typeof import('./visionCameraOutput')).useVisionCameraOutput;
  return chosen;
}

/** A stable hook that forwards to the chosen adapter. */
export function selectCardCamera(): UseCardCamera {
  return (options) => resolveAdapter()(options);
}
