import { Image } from 'expo-image';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, SectionList, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { listSeriesChips, listSets, sectionSets, type SerieChip, type SetListItem, type SetSectionKind } from '../catalog/sets';
import { getMeta, setMeta } from '../db/meta';
import type { Lang } from '../db/schema';
import type { Db } from '../db/types';
import { favKey, getCardLangs, getFavSets, toggleFavSet } from '../dex/prefs';
import { setLogoUri } from '../ui/images';
import { Segmented } from '../ui/Segmented';
import { colors } from '../ui/theme';
import { font } from '../ui/typography';

export const SETS_LANG_KEY = 'setsLang';

/** Japanese series names mostly start with the same words; the chip shows the part that tells them apart. */
export const shortSerieName = (name: string) => name.replace(/^ポケモンカードゲーム\s*/, '').trim() || name;

const pairs = <T,>(xs: T[]): T[][] => xs.reduce<T[][]>((rows, x, i) => (i % 2 ? rows[rows.length - 1].push(x) : rows.push([x]), rows), []);

export function SetsScreen({ db, onOpenSet, refreshKey = 0 }: { db: Db; onOpenSet: (set: SetListItem) => void; refreshKey?: number }) {
  const { t } = useTranslation();
  const [langs, setLangs] = useState<Lang[] | null>(null);
  const [lang, setLang] = useState<Lang | null>(null);
  const [serie, setSerie] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [favs, setFavs] = useState<Set<string>>(new Set());
  const [data, setData] = useState<{ sets: SetListItem[]; chips: SerieChip[] } | null>(null);

  // card languages can change in Settings while this tab is hidden, so they are re-read on focus
  useEffect(() => {
    let live = true;
    (async () => {
      const [enabled, saved, fav] = await Promise.all([getCardLangs(db), getMeta(db, SETS_LANG_KEY), getFavSets(db)]);
      if (!live) return;
      setLangs(enabled);
      setFavs(fav);
      setLang((cur) => {
        const want = cur ?? saved;
        return want && (enabled as string[]).includes(want) ? (want as Lang) : enabled[0];
      });
    })();
    return () => { live = false; };
  }, [db, refreshKey]);

  useEffect(() => {
    if (!lang) return;
    let live = true;
    (async () => {
      const sets = await listSets(db, lang);
      const chips = await listSeriesChips(db, lang, sets);
      if (live) setData({ sets, chips });
    })();
    return () => { live = false; };
  }, [db, lang, refreshKey]);

  const pickLang = (l: Lang) => {
    setLang(l);
    setSerie(null);
    setData(null);
    setMeta(db, SETS_LANG_KEY, l).catch(() => {});
  };

  const star = async (s: SetListItem) => setFavs(await toggleFavSet(db, s.lang, s.id));

  const sections = useMemo(
    () => (data ? sectionSets(data.sets, favs, { serie, query }).map((x) => ({ kind: x.kind, count: x.sets.length, data: pairs(x.sets) })) : []),
    [data, favs, serie, query],
  );

  if (!lang || !langs) return <View style={styles.root} />;
  const title: Record<SetSectionKind, string> = { favourites: t('sets.favourites'), started: t('sets.started'), all: t('sets.all') };
  const filtering = query.trim() !== '' || serie !== null;

  return (
    <View style={styles.root}>
      <View style={styles.top}>
        {langs.length > 1 && <Segmented options={langs.map((l) => ({ value: l, label: l.toUpperCase() }))} value={lang} onChange={pickLang} />}
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('sets.search')}
          placeholderTextColor={colors.muted}
          style={styles.search}
          autoCorrect={false}
          autoCapitalize="none"
          clearButtonMode="while-editing"
          returnKeyType="search"
        />
      </View>
      {data && data.chips.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipBar} contentContainerStyle={styles.chips}>
          <Chip label={t('sets.allSeries')} on={serie === null} onPress={() => setSerie(null)} />
          {data.chips.map((c) => <Chip key={c.id} label={shortSerieName(c.name)} on={serie === c.id} onPress={() => setSerie(c.id)} />)}
        </ScrollView>
      )}
      <SectionList
        key={lang}
        sections={sections}
        keyExtractor={(row) => row.map((s) => favKey(s.lang, s.id)).join('|')}
        contentContainerStyle={styles.list}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        stickySectionHeadersEnabled={false}
        ListEmptyComponent={data ? <Text style={styles.empty}>{filtering ? t('sets.noMatch') : t('sets.empty')}</Text> : undefined}
        renderSectionHeader={({ section }) => (
          <Text style={styles.sectionTitle}>{`${title[section.kind]}  `}<Text style={styles.sectionCount}>{section.count}</Text></Text>
        )}
        renderItem={({ item: row }) => (
          <View style={styles.row}>
            {row.map((s) => <SetTile key={s.id} set={s} fav={favs.has(favKey(s.lang, s.id))} onPress={() => onOpenSet(s)} onStar={() => star(s)} />)}
            {row.length === 1 && <View style={styles.filler} />}
          </View>
        )}
      />
    </View>
  );
}

function Chip({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress} style={[styles.chip, on && styles.chipOn]}>
      <Text style={[styles.chipText, on && styles.chipTextOn]} numberOfLines={1}>{label}</Text>
    </Pressable>
  );
}

function SetTile({ set, fav, onPress, onStar }: { set: SetListItem; fav: boolean; onPress: () => void; onStar: () => void }) {
  const { t } = useTranslation();
  const logo = setLogoUri(set.logoUrl);
  const ratio = set.total > 0 ? Math.min(1, set.owned / set.total) : 0;
  return (
    <Pressable accessibilityRole="button" testID={`set-${set.id}`} style={styles.tile} onPress={onPress}>
      <View style={styles.tileTop}>
        <View style={styles.logoBox}>
          {logo ? <Image source={{ uri: logo }} style={styles.logo} contentFit="contain" contentPosition="left" /> : <Text style={styles.code} numberOfLines={1}>{set.id}</Text>}
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: fav }}
          accessibilityLabel={fav ? t('sets.unstar', { name: set.name }) : t('sets.star', { name: set.name })}
          hitSlop={10}
          onPress={onStar}
          style={styles.star}
        >
          <Text style={[styles.starText, fav && styles.starOn]}>{fav ? '★' : '☆'}</Text>
        </Pressable>
      </View>
      <Text style={styles.name} numberOfLines={2}>{set.name}</Text>
      {set.enOnly && <Text style={styles.tag}>{t('sets.enOnly')}</Text>}
      <View style={styles.foot}>
        <Text style={[styles.count, set.owned > 0 && styles.countOn]}>{set.owned > 0 ? `${set.owned} / ${set.total}` : t('sets.cards', { count: set.total })}</Text>
        <View style={styles.bar}>{ratio > 0 && <View style={[styles.barFill, { width: `${Math.max(4, ratio * 100)}%` }]} />}</View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  top: { paddingHorizontal: 12, paddingTop: 8, gap: 10 },
  search: { backgroundColor: colors.panel, color: colors.text, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontFamily: font.regular, fontSize: 16 },
  // never let the list below squash the chip row: a shrunk horizontal ScrollView clips the chips' bottom half
  chipBar: { flexGrow: 0, flexShrink: 0, marginTop: 10 },
  chips: { paddingHorizontal: 12, paddingVertical: 2, gap: 8, alignItems: 'center' },
  chip: { paddingHorizontal: 14, minHeight: 36, justifyContent: 'center', borderRadius: 18, backgroundColor: colors.panel, maxWidth: 260 },
  chipOn: { backgroundColor: colors.text },
  chipText: { color: colors.text, fontSize: 15, fontFamily: font.medium },
  chipTextOn: { color: colors.bg, fontFamily: font.bold },
  list: { padding: 12, paddingBottom: 32 },
  sectionTitle: { color: colors.text, fontSize: 19, fontFamily: font.display, marginTop: 12, marginBottom: 10 },
  sectionCount: { color: colors.muted, fontFamily: font.displayMedium },
  row: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  filler: { flex: 1 },
  empty: { color: colors.muted, textAlign: 'center', marginTop: 40, fontFamily: font.regular, fontSize: 15 },
  tile: { flex: 1, backgroundColor: colors.panel, borderRadius: 12, padding: 12, gap: 8 },
  tileTop: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 },
  logoBox: { flex: 1, height: 40, justifyContent: 'center' },
  logo: { width: '100%', height: '100%' },
  code: { color: colors.gold, fontSize: 22, fontFamily: font.displayBold, letterSpacing: -0.3 },
  star: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', marginTop: -4, marginRight: -4 },
  starText: { color: colors.muted, fontFamily: font.regular, fontSize: 20 },
  starOn: { color: colors.gold },
  name: { color: colors.text, fontSize: 15, fontFamily: font.medium, lineHeight: 20, minHeight: 40 },
  tag: { color: colors.muted, borderColor: colors.track, borderWidth: 1, alignSelf: 'flex-start', fontSize: 11, fontFamily: font.bold, paddingHorizontal: 6, paddingVertical: 1, borderRadius: 4, overflow: 'hidden' },
  foot: { gap: 6 },
  count: { color: colors.muted, fontFamily: font.regular, fontSize: 13, fontVariant: ['tabular-nums'] },
  countOn: { color: colors.text, fontFamily: font.semibold },
  bar: { height: 4, borderRadius: 2, backgroundColor: colors.track, overflow: 'hidden' },
  barFill: { height: 4, borderRadius: 2, backgroundColor: colors.gold },
});
