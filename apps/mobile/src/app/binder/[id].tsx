import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useDb } from '../../db/DbContext';
import { getBinder } from '../../dex/binders';
import { BinderPageScreen } from '../../screens/BinderPageScreen';
import { colors } from '../../ui/theme';
import { font } from '../../ui/typography';

export default function BinderRoute() {
  const { id, card, fill } = useLocalSearchParams<{ id: string; card?: string; fill?: string }>();
  const binderId = Number(id);
  const db = useDb();
  const router = useRouter();
  const { t } = useTranslation();
  const [refreshKey, setRefreshKey] = useState(0);
  useFocusEffect(useCallback(() => setRefreshKey((k) => k + 1), []));
  const [name, setName] = useState('');
  const [menu, setMenu] = useState(false);
  useEffect(() => { getBinder(db, binderId).then((b) => setName(b?.name ?? '')); }, [db, binderId, refreshKey]);

  const overflow = () => (
    <Pressable accessibilityRole="button" accessibilityLabel={t('binder.overflow')} hitSlop={8} onPress={() => setMenu(true)} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: colors.text, fontSize: 24, fontFamily: font.semibold, marginTop: -6 }}>···</Text>
    </Pressable>
  );
  return (
    <>
      {/* swipe-back is off here: on iOS it competes with every horizontal drag (page flip, page bar) and a long drag of the bar left the binder; the back button stays */}
      <Stack.Screen options={{ headerShown: true, headerBackButtonDisplayMode: 'minimal', title: name, headerStyle: { backgroundColor: colors.bg }, headerTintColor: colors.gold, headerTitleStyle: { color: colors.text, fontFamily: font.display }, headerShadowVisible: false, headerRight: overflow, gestureEnabled: false }} />
      <BinderPageScreen
        db={db}
        binderId={binderId}
        initialCardId={card}
        fillCardId={fill === '1' ? card : undefined}
        refreshKey={refreshKey}
        menuOpen={menu}
        onCloseMenu={() => setMenu(false)}
        onRenamed={setName}
        onDeleted={() => router.back()}
        onOpenCard={(cardId, lang) => router.push({ pathname: '/card/[id]', params: { id: cardId, lang } })}
        onOpenSettings={() => router.push('/settings')}
      />
    </>
  );
}
