import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { useDb } from '../../db/DbContext';
import { CollectionScreen } from '../../screens/CollectionScreen';

export default function CollectionTab() {
  const db = useDb();
  const router = useRouter();
  const [refreshKey, setRefreshKey] = useState(0);
  useFocusEffect(useCallback(() => setRefreshKey((k) => k + 1), []));
  return <CollectionScreen db={db} refreshKey={refreshKey} onOpenCard={(id, lang) => router.push({ pathname: '/card/[id]', params: { id, lang } })} onOpenBinder={(id) => router.push({ pathname: '/binder/[id]', params: { id: String(id) } })} />;
}
