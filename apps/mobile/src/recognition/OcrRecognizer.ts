// The only file allowed to import the OCR plugin (design rule: swap engines here).
import { useRef } from 'react';
import { useTextRecognitionOutput } from 'vision-camera-ocr-plugin';
import type { OcrLine, Size } from './roi';

export type OcrFrame = { text: string; lines: OcrLine[]; image: Size | null };

export function useOcrOutput(onFrame: (f: OcrFrame) => void, onError?: (e: Error) => void) {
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
  return { output };
}
