import { createContext, useContext, type ReactNode } from 'react';
import type { CardCamera, CardCameraOptions, UseCardCamera } from './CardCamera';

const Ctx = createContext<UseCardCamera | null>(null);

/** Composition root hands the chosen camera adapter in here; Core code then asks for "a camera" without knowing which. */
export function CardCameraProvider({ useCamera, children }: { useCamera: UseCardCamera; children: ReactNode }) {
  return <Ctx.Provider value={useCamera}>{children}</Ctx.Provider>;
}

/** Hook-of-hooks: the provided adapter is stable for the app's life, so calling it here obeys the rules of hooks. */
export function useCardCamera(options: CardCameraOptions): CardCamera {
  const useCamera = useContext(Ctx);
  if (!useCamera) throw new Error('useCardCamera needs a <CardCameraProvider> above it (see src/app/_layout.tsx)');
  return useCamera(options);
}
