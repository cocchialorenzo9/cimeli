import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useDb } from '../../db/DbContext';
import type { Lang } from '../../db/schema';
import { favKey, getFavSets, toggleFavSet } from '../../dex/prefs';
import { SetPageScreen } from '../../screens/SetPageScreen';
import { colors } from '../../ui/theme';
import { font } from '../../ui/typography';

export default function SetPage() {
  const { id, lang, name } = useLocalSearchParams<{ id: string; lang: Lang; name?: string }>();
  const db = useDb();
  const router = useRouter();
  const [refreshKey, setRefreshKey] = useState(0);
  useFocusEffect(useCallback(() => setRefreshKey((k) => k + 1), []));
  const { t } = useTranslation();
  const [fav, setFav] = useState(false);
  useEffect(() => { getFavSets(db).then((f) => setFav(f.has(favKey(lang, id)))); }, [db, lang, id]);
  const label = name ?? id;
  const star = () => (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: fav }}
      accessibilityLabel={fav ? t('sets.unstar', { name: label }) : t('sets.star', { name: label })}
      hitSlop={10}
      onPress={async () => setFav((await toggleFavSet(db, lang, id)).has(favKey(lang, id)))}
    >
      <Text style={{ color: fav ? colors.gold : colors.muted, fontSize: 24 }}>{fav ? '★' : '☆'}</Text>
    </Pressable>
  );
  return (
    <>
      <Stack.Screen options={{ headerShown: true, headerBackButtonDisplayMode: 'minimal', title: label, headerStyle: { backgroundColor: colors.bg }, headerTintColor: colors.gold, headerTitleStyle: { color: colors.text, fontFamily: font.semibold }, headerShadowVisible: false, headerRight: star }} />
      <SetPageScreen db={db} setId={id} lang={lang} refreshKey={refreshKey} onOpenCard={(cardId) => router.push({ pathname: '/card/[id]', params: { id: cardId, lang } })} />
    </>
  );
}
