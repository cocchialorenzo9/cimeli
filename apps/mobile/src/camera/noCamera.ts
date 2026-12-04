// Adapter for the CardCamera port: no camera at all (iOS Simulator builds without the OCR plugin, unsupported devices).
// The Scan tab then shows "unavailable" plus its manual search; nothing here touches native code.
import type { UseCardCamera } from '../core/ports/CardCamera';

export const useNoCamera: UseCardCamera = () => ({
  status: 'unavailable',
  requestPermission: () => {},
  openSettings: () => {},
  preview: null,
});
