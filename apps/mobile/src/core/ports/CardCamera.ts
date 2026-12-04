import type { ReactElement } from 'react';
import type { OcrLine, Size } from '../recognition/roi';

/**
 * Port: "something that looks at the world and tells Core which text it sees".
 * Core (the scan flow) depends on this and nothing else about cameras. Adapters in `src/camera/` implement it.
 */

/** One recognised frame: all its text, the lines with their boxes (image pixels), and the image size if known. */
export type TextFrame = { text: string; lines: OcrLine[]; image: Size | null };

export type CameraStatus =
  | 'ready' // preview is showing and frames are flowing
  | 'permission-needed' // the user has not decided yet: call requestPermission()
  | 'permission-blocked' // the user said no for good: send them to the system settings
  | 'unavailable'; // this device or build has no usable camera (simulator, no OCR engine, ...)

export type CardCameraOptions = {
  /** Only deliver frames (and keep the camera running) while true, e.g. while the Scan tab is focused. */
  active: boolean;
  onFrame: (frame: TextFrame) => void;
  onError?: (error: Error) => void;
};

export type CardCamera = {
  status: CameraStatus;
  requestPermission: () => void;
  openSettings: () => void;
  /** The live preview to render behind the guide, or null when status is not 'ready'. Fills its parent. */
  preview: ReactElement | null;
};

/** A React hook, because camera lifetime follows the screen's. Implementations must be stable for the life of the app. */
export type UseCardCamera = (options: CardCameraOptions) => CardCamera;
