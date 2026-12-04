// Adapter for the CardCamera port: react-native-vision-camera + the OCR plugin's own camera output (ML Kit / Apple Vision).
// Works on iOS. On Android the plugin's output is rejected by the camera session, so Android uses ocrFrames.ts instead.
// Together with ocrFrames.ts this is the only place allowed to import `vision-camera-ocr-plugin` (see ARCHITECTURE.md).
import { createElement, useRef } from 'react';
import { Linking, StyleSheet } from 'react-native';
import { Camera, useCameraDevice, useCameraPermission } from 'react-native-vision-camera';
import { useTextRecognitionOutput } from 'vision-camera-ocr-plugin';
import type { CardCamera, UseCardCamera } from '../core/ports/CardCamera';

export const useVisionCameraOutput: UseCardCamera = ({ active, onFrame, onError }) => {
  const { hasPermission, canRequestPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice('back');
  const outRef = useRef<{ currentResolution?: { width: number; height: number } } | null>(null);
  const output = useTextRecognitionOutput({
    outputResolution: 'full',
    onTextRecognized: (result) => {
      // read the size when the frame arrives: it is not known yet when the hook first runs
      const r = outRef.current?.currentResolution;
      onFrame({
        text: result.text,
        image: r ? { w: Math.min(r.width, r.height), h: Math.max(r.width, r.height) } : null, // portrait
        lines: result.blocks.flatMap((b) =>
          b.lines.map((l) => ({
            text: l.text,
            box: { left: l.boundingBox.left, top: l.boundingBox.top, right: l.boundingBox.right, bottom: l.boundingBox.bottom },
          })),
        ),
      });
    },
    onError: onError ?? (() => {}),
  });
  outRef.current = output as unknown as typeof outRef.current;

  const status: CardCamera['status'] = !hasPermission ? (canRequestPermission ? 'permission-needed' : 'permission-blocked') : device == null ? 'unavailable' : 'ready';
  return {
    status,
    requestPermission: () => { requestPermission(); },
    openSettings: () => { Linking.openSettings(); },
    preview: status === 'ready' ? createElement(Camera, { style: StyleSheet.absoluteFill, isActive: active, device: device!, outputs: [output] }) : null,
  };
};
