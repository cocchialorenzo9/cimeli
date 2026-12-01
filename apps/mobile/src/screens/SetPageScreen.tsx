import { useEffect, useState } from 'react';
import { FlatList, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { listSetCards, setCompletion, type CardFilter, type SetCardRow } from '../dex/completion';
import type { Lang } from '../db/schema';
import type { Db } from '../db/types';
import { CardTile } from '../ui/CardTile';
import { CompletionRing } from '../ui/CompletionRing';
import { Segmented } from '../ui/Segmented';
import { colors } from '../ui/theme';
import { font } from '../ui/typography';

export function SetPageScreen({ db, setId, lang, onOpenCard, refreshKey = 0 }: { db: Db; setId: string; lang: Lang; onOpenCard: (cardId: string) => void; refreshKey?: number }) {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<CardFilter>('all');
  const [search, setSearch] = useState('');
  const [cards, setCards] = useState<SetCardRow[] | null>(null);
  const [progress, setProgress] = useState<{ owned: number; total: number } | null>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      const [rows, done] = await Promise.all([listSetCards(db, setId, lang, filter, search), setCompletion(db, setId, lang)]);
      if (live) { setCards(rows); setProgress(done); }
    })();
    return () => { live = false; };
  }, [db, setId, lang, filter, search, refreshKey]);

  return (
    <View style={styles.root}>
      <View style={styles.top}>
        <View style={styles.row}>
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={t('setPage.search')}
            placeholderTextColor={colors.muted}
            style={styles.search}
            autoCorrect={false}
            autoCapitalize="none"
            clearButtonMode="while-editing"
          />
          {progress && <CompletionRing owned={progress.owned} total={progress.total} />}
        </View>
        <Segmented
          options={[{ value: 'all', label: t('setPage.all') }, { value: 'owned', label: t('setPage.owned') }, { value: 'missing', label: t('setPage.missing') }]}
          value={filter}
          onChange={setFilter}
        />
      </View>
      <FlatList
        data={cards ?? []}
        numColumns={3}
        keyExtractor={(c) => c.id}
        contentContainerStyle={styles.grid}
        columnWrapperStyle={{ gap: 10 }}
        keyboardDismissMode="on-drag"
        ListEmptyComponent={cards ? <Text style={styles.empty}>{t('setPage.empty')}</Text> : undefined}
        renderItem={({ item }) => <CardTile localId={item.localId} name={item.name} imageUrl={item.imageUrl} quantity={item.quantity} onPress={() => onOpenCard(item.id)} />}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  top: { padding: 12, gap: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  search: { flex: 1, backgroundColor: colors.panel, color: colors.text, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontFamily: font.regular, fontSize: 16 },
  grid: { padding: 12, gap: 10 },
  empty: { color: colors.muted, textAlign: 'center', marginTop: 40 },
});
