import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { useDb } from '../../db/DbContext';
import { SetsScreen } from '../../screens/SetsScreen';

export default function SetsTab() {
  const db = useDb();
  const router = useRouter();
  const [refreshKey, setRefreshKey] = useState(0);
  // owned counts change while another tab is in front, so reload when this one comes back
  useFocusEffect(useCallback(() => setRefreshKey((k) => k + 1), []));
  return <SetsScreen db={db} refreshKey={refreshKey} onOpenSet={(s) => router.push({ pathname: '/set/[id]', params: { id: s.id, lang: s.lang, name: s.name } })} />;
}
