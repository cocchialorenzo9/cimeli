import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { useDb } from '../../db/DbContext';
import type { Lang } from '../../db/schema';
import { SetPageScreen } from '../../screens/SetPageScreen';
import { colors } from '../../ui/theme';

export default function SetPage() {
  const { id, lang, name } = useLocalSearchParams<{ id: string; lang: Lang; name?: string }>();
  const db = useDb();
  const router = useRouter();
  const [refreshKey, setRefreshKey] = useState(0);
  useFocusEffect(useCallback(() => setRefreshKey((k) => k + 1), []));
  return (
    <>
      <Stack.Screen options={{ headerShown: true, headerBackButtonDisplayMode: 'minimal', title: name ?? id, headerStyle: { backgroundColor: colors.bg }, headerTintColor: colors.gold }} />
      <SetPageScreen db={db} setId={id} lang={lang} refreshKey={refreshKey} onOpenCard={(cardId) => router.push({ pathname: '/card/[id]', params: { id: cardId, lang } })} />
    </>
  );
}
