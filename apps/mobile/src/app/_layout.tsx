import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { startBackfill } from '../catalog/backfill';
import { selectCardCamera } from '../camera';
import { CatalogGate } from '../catalog/CatalogGate';
import { CardCameraProvider } from '../core/ports/CardCameraProvider';
import { DbProvider } from '../db/DbContext';
import { openDb } from '../db/expoDb';
import { migrate } from '../db/schema';
import type { Db } from '../db/types';
import { deviceLanguageCode } from '../i18n/device';
import { applyLanguagePreference } from '../i18n';
import { colors } from '../ui/theme';
import { fontFiles } from '../ui/fontFiles';

// Composition root: the one place that picks the adapter for each port (see ARCHITECTURE.md).
const useCamera = selectCardCamera();

export default function RootLayout() {
  const [db, setDb] = useState<Db | null>(null);
  // bundled with the app, so this resolves in a frame; on an error the app still runs on the system font
  const [fontsLoaded, fontError] = useFonts(fontFiles);

  useEffect(() => {
    (async () => {
      const d = await openDb();
      await migrate(d);
      await applyLanguagePreference(d, deviceLanguageCode());
      setDb(d);
    })();
  }, []);

  if (!db || (!fontsLoaded && !fontError)) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  return (
    <DbProvider db={db}>
      <StatusBar style="light" />
      <CardCameraProvider useCamera={useCamera}>
        <CatalogGate db={db}>
          <BackfillOnReady db={db} />
          <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
        </CatalogGate>
      </CardCameraProvider>
    </DbProvider>
  );
}

/** Mounted inside the catalogue gate, so it starts only once the catalogue is ready: fetches details for owned cards that lack them. */
function BackfillOnReady({ db }: { db: Db }) {
  useEffect(() => { startBackfill(db); }, [db]);
  return null;
}
