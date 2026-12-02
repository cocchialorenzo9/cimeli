import { Image } from 'expo-image';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useBackfill } from '../catalog/backfill';
import { filterOptions, listHistory, queryCollection, ruleIsEmpty, type CollectionRow, type CollectionRule, type FilterOptions, type HistoryRow } from '../dex/collection';
import type { Lang } from '../db/schema';
import type { Db } from '../db/types';
import { cardImageUri } from '../ui/images';
import { FilterBar, PickerSheet, type FilterKind, type PickItem } from '../ui/FilterEditor';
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
  const [sel, setSel] = useState<Record<FilterKind, string[]>>({ pokemon: [], artist: [], set: [], language: [], variant: [] });
  const [picking, setPicking] = useState<FilterKind | null>(null);
  const [options, setOptions] = useState<FilterOptions | null>(null);
  const backfill = useBackfill();
  const fetching = backfill.running && backfill.total > 0 && backfill.done < backfill.total;
  // reload as details arrive, but not on every single card
  const detailsKey = backfill.running ? Math.floor(backfill.done / 10) : `idle${backfill.done}`;
  const uiLang = i18n.language === 'it' ? 'it' : 'en';

  const rule: CollectionRule = useMemo(() => ({ pokemon: sel.pokemon.map(Number), artists: sel.artist, setIds: sel.set, languages: sel.language, variants: sel.variant }), [sel]);
  const filtering = !ruleIsEmpty(rule);

  useEffect(() => {
    let live = true;
    (async () => {
      const [c, h, o] = await Promise.all([queryCollection(db, rule), listHistory(db), filterOptions(db, uiLang)]);
      if (live) { setCards(c); setHistory(h); setOptions(o); }
    })();
    return () => { live = false; };
  }, [db, refreshKey, rule, detailsKey, uiLang]);

  const items = (kind: FilterKind): PickItem[] => {
    if (!options) return [];
    switch (kind) {
      case 'pokemon': return options.pokemon.map((p) => ({ key: String(p.dexId), label: p.label, count: p.count }));
      case 'artist': return options.artists.map((a) => ({ key: a.value, label: a.label, count: a.count }));
      case 'set': return options.sets.map((x) => ({ key: x.id, label: x.label, count: x.count }));
      case 'language': return options.languages.map((l) => ({ key: l.value, label: t(`settings.langName.${l.value}`, { defaultValue: l.value.toUpperCase() }), count: l.count }));
      case 'variant': return options.variants.map((v) => ({ key: v.value, label: t(`variant.${v.value}`, { defaultValue: v.value }), count: v.count }));
    }
  };
  const labelOf = (kind: FilterKind, key: string) => items(kind).find((i) => i.key === key)?.label ?? (kind === 'pokemon' ? `#${key}` : key);
  const clearAll = () => setSel({ pokemon: [], artist: [], set: [], language: [], variant: [] });
  const countLine = cards && filtering
    ? t((sel.pokemon.length || sel.artist.length) && fetching ? 'filters.countSoFar' : 'filters.count', { count: cards.length })
    : null;

  const date = (ts: number) => new Date(ts).toLocaleDateString(i18n.language);
  return (
    <View style={styles.root}>
      <View style={styles.pad}>
        <Segmented options={[{ value: 'cards', label: t('collection.cards') }, { value: 'binders', label: t('binder.segment') }, { value: 'history', label: t('collection.history') }]} value={tab} onChange={setTab} />
      </View>
      {tab === 'cards' ? (
        <>
        <FilterBar selected={sel} labelOf={labelOf} onOpen={setPicking} onClear={(k) => setSel((s) => ({ ...s, [k]: [] }))} />
        {fetching && (
          <View style={styles.banner} accessibilityLabel={t('filters.loading', { done: backfill.done, total: backfill.total })}>
            <Text style={styles.bannerText}>{t('filters.loading', { done: backfill.done, total: backfill.total })}</Text>
            <View style={styles.bannerBar}><View style={[styles.bannerFill, { width: `${Math.max(2, (backfill.done / backfill.total) * 100)}%` }]} /></View>
          </View>
        )}
        {countLine && <Text style={styles.countLine} accessibilityLiveRegion="polite">{countLine}</Text>}
        <FlatList
          data={cards ?? []}
          keyExtractor={(r) => r.cardId}
          contentContainerStyle={styles.list}
          ListEmptyComponent={cards ? (filtering ? (
            <View style={styles.noMatch}>
              <Text style={styles.empty}>{t('filters.noMatch')}</Text>
              <Pressable accessibilityRole="button" onPress={clearAll} style={styles.clearAll}><Text style={styles.clearAllText}>{t('filters.clearAll')}</Text></Pressable>
            </View>
          ) : <Text style={styles.empty}>{t('collection.emptyCards')}</Text>) : undefined}
          renderItem={({ item }) => (
            <Line name={item.name} sub={`${item.setId} · ${item.localId} · ${item.lang.toUpperCase()}`} image={item.imageUrl} right={`×${item.quantity}`} onPress={() => onOpenCard(item.cardId, item.lang)} />
          )}
        />
        </>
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
      {picking && (
        <PickerSheet
          kind={picking}
          items={items(picking)}
          selected={sel[picking]}
          loading={fetching}
          onChange={(keys) => setSel((s) => ({ ...s, [picking]: keys }))}
          onClose={() => setPicking(null)}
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
  banner: { paddingHorizontal: 12, paddingTop: 8, gap: 6 },
  bannerText: { color: colors.muted, fontFamily: font.regular, fontSize: 13, fontVariant: ['tabular-nums'] },
  bannerBar: { height: 4, borderRadius: 2, backgroundColor: colors.track, overflow: 'hidden' },
  bannerFill: { height: 4, borderRadius: 2, backgroundColor: colors.gold },
  countLine: { color: colors.muted, fontFamily: font.regular, fontSize: 13, paddingHorizontal: 12, paddingTop: 8, fontVariant: ['tabular-nums'] },
  noMatch: { alignItems: 'center', gap: 12 },
  clearAll: { minHeight: 44, borderRadius: 10, backgroundColor: colors.gold, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center' },
  clearAllText: { color: colors.bg, fontFamily: font.semibold, fontSize: 16 },
  empty: { color: colors.muted, textAlign: 'center', marginTop: 40, paddingHorizontal: 24 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.panel, borderRadius: 12, padding: 8 },
  thumb: { width: 44, height: 62, borderRadius: 4, backgroundColor: colors.bg },
  info: { flex: 1, gap: 2 },
  name: { color: colors.text, fontSize: 16, fontFamily: font.semibold },
  sub: { color: colors.muted, fontFamily: font.regular, fontSize: 13 },
  right: { color: colors.muted, fontSize: 14, fontFamily: font.semibold, fontVariant: ['tabular-nums'] },
});
