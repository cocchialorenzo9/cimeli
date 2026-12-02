import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { listCollection, listHistory, type CollectionRow, type HistoryRow } from '../dex/collection';
import type { Lang } from '../db/schema';
import type { Db } from '../db/types';
import { cardImageUri } from '../ui/images';
import { BindersTab } from './BindersTab';
import { Segmented } from '../ui/Segmented';
import { colors } from '../ui/theme';
import { font } from '../ui/typography';

type Tab = 'cards' | 'binders' | 'history';

export function CollectionScreen({ db, onOpenCard, onOpenBinder, refreshKey = 0 }: { db: Db; onOpenCard: (cardId: string, lang: Lang) => void; onOpenBinder?: (binderId: number) => void; refreshKey?: number }) {
  const { t, i18n } = useTranslation();
  const [tab, setTab] = useState<Tab>('cards');
  const [cards, setCards] = useState<CollectionRow[] | null>(null);
  const [history, setHistory] = useState<HistoryRow[] | null>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      const [c, h] = await Promise.all([listCollection(db), listHistory(db)]);
      if (live) { setCards(c); setHistory(h); }
    })();
    return () => { live = false; };
  }, [db, refreshKey]);

  const date = (ts: number) => new Date(ts).toLocaleDateString(i18n.language);
  return (
    <View style={styles.root}>
      <View style={styles.pad}>
        <Segmented options={[{ value: 'cards', label: t('collection.cards') }, { value: 'binders', label: t('binder.segment') }, { value: 'history', label: t('collection.history') }]} value={tab} onChange={setTab} />
      </View>
      {tab === 'cards' ? (
        <FlatList
          data={cards ?? []}
          keyExtractor={(r) => r.cardId}
          contentContainerStyle={styles.list}
          ListEmptyComponent={cards ? <Text style={styles.empty}>{t('collection.emptyCards')}</Text> : undefined}
          renderItem={({ item }) => (
            <Line name={item.name} sub={`${item.setId} · ${item.localId} · ${item.lang.toUpperCase()}`} image={item.imageUrl} right={`×${item.quantity}`} onPress={() => onOpenCard(item.cardId, item.lang)} />
          )}
        />
      ) : tab === 'binders' ? (
        <BindersTab db={db} refreshKey={refreshKey} onOpenBinder={(id) => onOpenBinder?.(id)} />
      ) : (
        <FlatList
          data={history ?? []}
          keyExtractor={(r) => String(r.id)}
          contentContainerStyle={styles.list}
          ListEmptyComponent={history ? <Text style={styles.empty}>{t('collection.emptyHistory')}</Text> : undefined}
          renderItem={({ item }) => (
            <Line name={item.name} sub={`${item.setId} · ${item.localId} · ${(item.language ?? item.lang).toUpperCase()}`} image={item.imageUrl} right={date(item.takenAt)} onPress={() => onOpenCard(item.cardId, item.lang)} />
          )}
        />
      )}
    </View>
  );
}

function Line({ name, sub, image, right, onPress }: { name: string; sub: string; image: string | null; right: string; onPress: () => void }) {
  const uri = cardImageUri(image, 'low');
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${name} ${sub}`} style={styles.line} onPress={onPress}>
      {uri ? <Image source={{ uri }} style={styles.thumb} contentFit="cover" accessibilityIgnoresInvertColors /> : <View style={styles.thumb} />}
      <View style={styles.info}>
        <Text style={styles.name} numberOfLines={2}>{name}</Text>
        <Text style={styles.sub}>{sub}</Text>
      </View>
      <Text style={styles.right}>{right}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  pad: { padding: 12 },
  list: { paddingHorizontal: 12, paddingBottom: 24, gap: 6 },
  empty: { color: colors.muted, textAlign: 'center', marginTop: 40, paddingHorizontal: 24 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.panel, borderRadius: 12, padding: 8 },
  thumb: { width: 44, height: 62, borderRadius: 4, backgroundColor: colors.bg },
  info: { flex: 1, gap: 2 },
  name: { color: colors.text, fontSize: 16, fontFamily: font.semibold },
  sub: { color: colors.muted, fontFamily: font.regular, fontSize: 13 },
  right: { color: colors.muted, fontSize: 14, fontFamily: font.semibold, fontVariant: ['tabular-nums'] },
});
