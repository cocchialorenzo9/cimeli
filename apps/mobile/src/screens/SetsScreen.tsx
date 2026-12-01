import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { listSeriesChips, listSets, type SerieChip, type SetListItem } from '../catalog/sets';
import { getMeta, setMeta } from '../db/meta';
import { LANGS, type Lang } from '../db/schema';
import type { Db } from '../db/types';
import { CompletionRing } from '../ui/CompletionRing';
import { setLogoUri } from '../ui/images';
import { Segmented } from '../ui/Segmented';
import { colors } from '../ui/theme';

export const SETS_LANG_KEY = 'setsLang';
const isLang = (v: string | null): v is Lang => (LANGS as readonly string[]).includes(v ?? '');
const LANG_OPTIONS = LANGS.map((l) => ({ value: l, label: l.toUpperCase() }));

export function SetsScreen({ db, onOpenSet, refreshKey = 0 }: { db: Db; onOpenSet: (set: SetListItem) => void; refreshKey?: number }) {
  const { t } = useTranslation();
  const [lang, setLang] = useState<Lang | null>(null);
  const [serie, setSerie] = useState<string | null>(null);
  const [data, setData] = useState<{ sets: SetListItem[]; chips: SerieChip[] } | null>(null);

  useEffect(() => { getMeta(db, SETS_LANG_KEY).then((v) => setLang(isLang(v) ? v : 'ja')); }, [db]);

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

  if (!lang) return <View style={styles.root} />;
  const shown = data ? data.sets.filter((s) => !serie || s.serie === serie) : [];
  return (
    <View style={styles.root}>
      <View style={styles.pad}><Segmented options={LANG_OPTIONS} value={lang} onChange={pickLang} /></View>
      {data && data.chips.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipBar} contentContainerStyle={styles.chips}>
          <Chip label={t('sets.allSeries')} on={serie === null} onPress={() => setSerie(null)} />
          {data.chips.map((c) => <Chip key={c.id} label={c.name} on={serie === c.id} onPress={() => setSerie(c.id)} />)}
        </ScrollView>
      )}
      <FlatList
        key={lang}
        data={shown}
        numColumns={2}
        keyExtractor={(s) => `${s.lang}-${s.id}`}
        contentContainerStyle={styles.grid}
        columnWrapperStyle={{ gap: 12 }}
        ListEmptyComponent={data ? <Text style={styles.empty}>{t('sets.empty')}</Text> : undefined}
        renderItem={({ item }) => <SetTile set={item} onPress={() => onOpenSet(item)} />}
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

function SetTile({ set, onPress }: { set: SetListItem; onPress: () => void }) {
  const { t } = useTranslation();
  const logo = setLogoUri(set.logoUrl);
  return (
    <Pressable accessibilityRole="button" testID={`set-${set.id}`} style={styles.tile} onPress={onPress}>
      <View style={styles.logoBox}>
        {logo ? <Image source={{ uri: logo }} style={styles.logo} contentFit="contain" /> : <Text style={styles.code} numberOfLines={1}>{set.id}</Text>}
      </View>
      <Text style={styles.name} numberOfLines={2}>{set.name}</Text>
      {set.enOnly && <Text style={styles.tag}>{t('sets.enOnly')}</Text>}
      <View style={styles.foot}>
        <Text style={styles.count}>{`${set.owned} / ${set.total}`}</Text>
        <CompletionRing owned={set.owned} total={set.total} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  pad: { padding: 12 },
  chipBar: { flexGrow: 0 },
  chips: { paddingHorizontal: 12, paddingBottom: 8, gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 16, backgroundColor: colors.panel, maxWidth: 220 },
  chipOn: { backgroundColor: colors.gold },
  chipText: { color: colors.muted, fontWeight: '600' },
  chipTextOn: { color: colors.bg },
  grid: { padding: 12, gap: 12 },
  empty: { color: colors.muted, textAlign: 'center', marginTop: 40 },
  tile: { flex: 1, backgroundColor: colors.panel, borderRadius: 14, padding: 12, gap: 6 },
  logoBox: { height: 56, alignItems: 'center', justifyContent: 'center' },
  logo: { width: '100%', height: '100%' },
  code: { color: colors.gold, fontSize: 24, fontWeight: '800' },
  name: { color: colors.text, fontSize: 14, minHeight: 36 },
  tag: { color: colors.bg, backgroundColor: colors.gold, alignSelf: 'flex-start', fontSize: 11, fontWeight: '700', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, overflow: 'hidden' },
  foot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  count: { color: colors.muted, fontSize: 13 },
});
