import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { TabIcon, type TabIconName } from '../../ui/TabIcon';
import { colors } from '../../ui/theme';

const icon = (name: TabIconName) => ({ color }: { color: unknown }) => <TabIcon name={name} color={String(color)} />;

export default function TabsLayout() {
  const { t } = useTranslation();
  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.gold,
        headerTitleStyle: { color: colors.text, fontWeight: '700' },
        headerShadowVisible: false,
        tabBarStyle: { backgroundColor: colors.bg, borderTopColor: colors.panel },
        tabBarActiveTintColor: colors.gold,
        tabBarInactiveTintColor: colors.muted,
      }}
    >
      <Tabs.Screen name="index" options={{ title: t('tabs.sets'), tabBarIcon: icon('sets') }} />
      <Tabs.Screen name="scan" options={{ title: t('tabs.scan'), tabBarIcon: icon('scan') }} />
      <Tabs.Screen name="collection" options={{ title: t('tabs.collection'), tabBarIcon: icon('collection') }} />
      <Tabs.Screen name="settings" options={{ title: t('tabs.settings'), tabBarIcon: icon('settings') }} />
    </Tabs>
  );
}
