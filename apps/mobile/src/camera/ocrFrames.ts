// Adapter for the CardCamera port: react-native-vision-camera's plain frame output + the OCR plugin's TextRecognizer.
// Used on Android, where the plugin's own camera output is rejected by the camera session (see ARCHITECTURE.md).
// Together with visionCameraOutput.ts this is the only place allowed to import `vision-camera-ocr-plugin`.
import { createElement, useCallback, useRef } from 'react';
import { Linking, StyleSheet } from 'react-native';
import { Camera, useCameraDevice, useCameraPermission, useFrameOutput } from 'react-native-vision-camera';
import { scheduleOnRN } from 'react-native-worklets';
import { useTextRecognizer } from 'vision-camera-ocr-plugin';
import type { CardCamera, TextFrame, UseCardCamera } from '../core/ports/CardCamera';

export const useVisionCameraFrames: UseCardCamera = ({ active, onFrame, onError }) => {
  const { hasPermission, canRequestPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice('back');
  const recognizer = useTextRecognizer();

  // The frame callback runs on the camera thread, so it hands plain data back to JS through these stable functions.
  const onFrameRef = useRef(onFrame);
  onFrameRef.current = onFrame;
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  const deliver = useCallback((f: TextFrame) => onFrameRef.current(f), []);
  const fail = useCallback((message: string) => onErrorRef.current?.(new Error(message)), []);

  const output = useFrameOutput({
    pixelFormat: 'yuv', // what ML Kit reads natively
    dropFramesWhileBusy: true,
    onFrame(frame) {
      'worklet';
      try {
        const result = recognizer.recognizeText(frame);
        const lines: TextFrame['lines'] = [];
        for (const block of result.blocks) {
          for (const l of block.lines) {
            lines.push({ text: l.text, box: { left: l.boundingBox.left, top: l.boundingBox.top, right: l.boundingBox.right, bottom: l.boundingBox.bottom } });
          }
        }
        scheduleOnRN(deliver, {
          text: result.text,
          lines,
          image: { w: Math.min(frame.width, frame.height), h: Math.max(frame.width, frame.height) }, // portrait
        });
      } catch (e) {
        scheduleOnRN(fail, e instanceof Error ? e.message : String(e));
      } finally {
        frame.dispose();
      }
    },
  });

  const status: CardCamera['status'] = !hasPermission ? (canRequestPermission ? 'permission-needed' : 'permission-blocked') : device == null ? 'unavailable' : 'ready';
  return {
    status,
    requestPermission: () => { requestPermission(); },
    openSettings: () => { Linking.openSettings(); },
    preview: status === 'ready' ? createElement(Camera, { style: StyleSheet.absoluteFill, isActive: active, device: device!, outputs: [output] }) : null,
  };
};
