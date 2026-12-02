import { useIsFocused, useRouter } from 'expo-router';
import { useDb } from '../../db/DbContext';
import { ScanScreen } from '../../scan/ScanScreen';

export default function ScanTab() {
  const db = useDb();
  const router = useRouter();
  return <ScanScreen db={db} focused={useIsFocused()} onOpenCard={(c) => router.push({ pathname: '/card/[id]', params: { id: c.cardId, lang: c.displayLang } })} onOpenBinder={(b, card, filled) => router.push({ pathname: '/binder/[id]', params: { id: String(b.id), card, ...(filled ? { fill: '1' } : {}) } })} />;
}
