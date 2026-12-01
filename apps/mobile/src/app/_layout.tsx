import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { CatalogGate } from '../catalog/CatalogGate';
import { DbProvider } from '../db/DbContext';
import { openDb } from '../db/expoDb';
import { migrate } from '../db/schema';
import type { Db } from '../db/types';
import { deviceLanguageCode } from '../i18n/device';
import { applyLanguagePreference } from '../i18n';
import { colors } from '../ui/theme';

export default function RootLayout() {
  const [db, setDb] = useState<Db | null>(null);

  useEffect(() => {
    (async () => {
      const d = await openDb();
      await migrate(d);
      await applyLanguagePreference(d, deviceLanguageCode());
      setDb(d);
    })();
  }, []);

  if (!db) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;
  return (
    <DbProvider db={db}>
      <StatusBar style="light" />
      <CatalogGate db={db}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
      </CatalogGate>
    </DbProvider>
  );
}
