import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { useDb } from '../../db/DbContext';
import type { Lang } from '../../db/schema';
import { CardPageScreen } from '../../screens/CardPageScreen';
import { colors } from '../../ui/theme';

export default function CardPage() {
  const { id, lang } = useLocalSearchParams<{ id: string; lang: Lang }>();
  const db = useDb();
  const router = useRouter();
  const [refreshKey, setRefreshKey] = useState(0);
  useFocusEffect(useCallback(() => setRefreshKey((k) => k + 1), []));
  return (
    <>
      <Stack.Screen options={{ headerShown: true, headerBackButtonDisplayMode: 'minimal', title: '', headerStyle: { backgroundColor: colors.bg }, headerTintColor: colors.gold, headerShadowVisible: false }} />
      <CardPageScreen db={db} cardId={id} lang={lang} refreshKey={refreshKey} onOpenBinder={(binderId) => router.push({ pathname: '/binder/[id]', params: { id: String(binderId), card: id } })} />
    </>
  );
}
