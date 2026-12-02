import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { listSets, type SetListItem } from '../catalog/sets';
import type { Lang } from '../db/schema';
import type { Db } from '../db/types';
import { BinderNameError, createPicksBinder, createSetBinder, listBinders, suggestSetBinders, type BinderSummary, type SetSuggestion } from '../dex/binders';
import { getCardLangs } from '../dex/prefs';
import { Segmented } from '../ui/Segmented';
import { Sheet, SheetButton } from '../ui/Sheet';
import { colors } from '../ui/theme';
import { font } from '../ui/typography';
import { NameSheet } from './BinderSheets';

type Creating = { step: 'kind' } | { step: 'set' } | { step: 'picks' } | { step: 'setName'; set: SetListItem };

/** The Binders segment of Collection: your binders with progress, "New binder", and set suggestions from sets you have started. */
export function BindersTab({ db, onOpenBinder, refreshKey = 0 }: { db: Db; onOpenBinder: (binderId: number) => void; refreshKey?: number }) {
  const { t, i18n } = useTranslation();
  const uiLang: Lang = i18n.language === 'it' ? 'it' : 'en';
  const [rows, setRows] = useState<BinderSummary[] | null>(null);
  const [suggestions, setSuggestions] = useState<SetSuggestion[]>([]);
  const [creating, setCreating] = useState<Creating | null>(null);

  useEffect(() => {
    let live = true;
    (async () => {
      const [list, langs] = await Promise.all([listBinders(db, uiLang), getCardLangs(db)]);
      // a set is per language, so suggest across every language the user collects, most owned first
      const perLang = await Promise.all(langs.map((l) => suggestSetBinders(db, l)));
      const sug = perLang.flat().sort((a, b) => b.owned - a.owned).slice(0, 3);
      if (live) { setRows(list); setSuggestions(sug); }
    })();
    return () => { live = false; };
  }, [db, uiLang, refreshKey]);

  /** A suggestion has no name field: the set's name, with the language added if that name is already taken. */
  const createFromSuggestion = async (s: SetSuggestion) => {
    try { onOpenBinder(await createSetBinder(db, { name: s.name, setId: s.setId, lang: s.lang })); } catch (e) {
      if (!(e instanceof BinderNameError)) throw e;
      // the name is taken: add the language, then a number until it is free
      for (let n = 1; ; n++) {
        const name = `${s.name} (${s.lang.toUpperCase()})${n > 1 ? ` ${n}` : ''}`;
        try { onOpenBinder(await createSetBinder(db, { name, setId: s.setId, lang: s.lang })); return; } catch (e2) { if (!(e2 instanceof BinderNameError)) throw e2; }
      }
    }
  };

  const empty = rows?.length === 0;
  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.list}>
        <Pressable accessibilityRole="button" style={({ pressed }) => [styles.new, pressed && { opacity: 0.85 }]} onPress={() => setCreating({ step: 'kind' })}>
          <Text style={styles.newText}>{t('binder.new')}</Text>
        </Pressable>
        {empty && <Text style={styles.intro}>{t('binder.emptyIntro')}</Text>}
        {rows?.map(({ binder, owned, total }) => {
          const ratio = total > 0 ? owned / total : 0;
          return (
            <Pressable key={binder.id} accessibilityRole="button" accessibilityLabel={`${binder.name} ${t('binder.row', { owned, total })}`} style={styles.row} onPress={() => onOpenBinder(binder.id)}>
              <View style={styles.rowTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name} numberOfLines={2}>{binder.name}</Text>
                  <Text style={styles.sub}>{binder.kind === 'set' ? t('binder.rowSet', { lang: (binder.lang ?? '').toUpperCase() }) : t('binder.rowPicks')}</Text>
                </View>
                <Text style={styles.count}>{t('binder.row', { owned, total })}</Text>
              </View>
              <View style={styles.bar}>{ratio > 0 && <View style={[styles.barFill, { width: `${Math.max(4, ratio * 100)}%` }]} />}</View>
            </Pressable>
          );
        })}
        {rows && suggestions.length > 0 && <Text style={styles.section}>{t('binder.suggestions')}</Text>}
        {suggestions.map((s) => (
          <View key={`${s.lang}:${s.setId}`} style={styles.row}>
            <View style={styles.rowTop}>
              <Text style={[styles.name, { flex: 1 }]} numberOfLines={2}>{t('binder.suggestRow', { name: s.name, owned: s.owned, total: s.total })}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={`${t('binder.create')} ${s.name}`} onPress={() => createFromSuggestion(s)} style={styles.chip}>
                <Text style={styles.chipText}>{t('binder.create')}</Text>
              </Pressable>
            </View>
          </View>
        ))}
        {empty && suggestions.length === 0 && <Text style={styles.hint}>{t('binder.suggestHint')}</Text>}
      </ScrollView>

      {creating?.step === 'kind' && (
        <Sheet title={t('binder.newTitle')} closeLabel={t('binder.close')} onClose={() => setCreating(null)}>
          <Choice title={t('binder.fromSet')} hint={t('binder.fromSetHint')} onPress={() => setCreating({ step: 'set' })} />
          <Choice title={t('binder.fromPicks')} hint={t('binder.fromPicksHint')} onPress={() => setCreating({ step: 'picks' })} />
        </Sheet>
      )}
      {creating?.step === 'set' && <SetChooser db={db} fallback={uiLang} onClose={() => setCreating(null)} onChoose={(set) => setCreating({ step: 'setName', set })} />}
      {creating?.step === 'setName' && (
        <NameSheet
          title={t('binder.newTitle')}
          initial={creating.set.name}
          onClose={() => setCreating(null)}
          onSave={async (name) => { const id = await createSetBinder(db, { name, setId: creating.set.id, lang: creating.set.lang }); setCreating(null); onOpenBinder(id); }}
        />
      )}
      {creating?.step === 'picks' && (
        <NameSheet title={t('binder.newTitle')} onClose={() => setCreating(null)} onSave={async (name) => { const id = await createPicksBinder(db, name); setCreating(null); onOpenBinder(id); }} />
      )}
    </View>
  );
}

function Choice({ title, hint, onPress }: { title: string; hint: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" style={styles.choice} onPress={onPress}>
      <Text style={styles.name}>{title}</Text>
      <Text style={styles.sub}>{hint}</Text>
    </Pressable>
  );
}

function SetChooser({ db, fallback, onChoose, onClose }: { db: Db; fallback: Lang; onChoose: (s: SetListItem) => void; onClose: () => void }) {
  const { t } = useTranslation();
  const [langs, setLangs] = useState<Lang[] | null>(null);
  const [lang, setLang] = useState<Lang>(fallback);
  const [sets, setSets] = useState<SetListItem[]>([]);
  const [query, setQuery] = useState('');
  useEffect(() => { getCardLangs(db).then((l) => { setLangs(l); setLang(l[0] ?? fallback); }); }, [db, fallback]);
  useEffect(() => { listSets(db, lang).then(setSets); }, [db, lang]);
  const q = query.trim().toLowerCase();
  const shown = sets.filter((s) => !q || s.name.toLowerCase().includes(q) || s.id.toLowerCase().includes(q));
  return (
    <Sheet title={t('binder.chooseSet')} closeLabel={t('binder.close')} onClose={onClose}>
      {langs && langs.length > 1 && <Segmented options={langs.map((l) => ({ value: l, label: l.toUpperCase() }))} value={lang} onChange={setLang} />}
      <TextInput value={query} onChangeText={setQuery} placeholder={t('binder.searchSets')} accessibilityLabel={t('binder.searchSets')} placeholderTextColor={colors.muted} style={styles.search} autoCorrect={false} autoCapitalize="none" clearButtonMode="while-editing" />
      {shown.slice(0, 60).map((s) => (
        <Pressable key={`${s.lang}:${s.id}`} accessibilityRole="button" accessibilityLabel={s.name} style={styles.choice} onPress={() => onChoose(s)}>
          <Text style={styles.name} numberOfLines={2}>{s.name}</Text>
          <Text style={styles.sub}>{`${s.id} · ${t('sets.cards', { count: s.total })}`}</Text>
        </Pressable>
      ))}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  list: { paddingHorizontal: 12, paddingBottom: 24, gap: 6 },
  new: { minHeight: 44, borderRadius: 10, backgroundColor: colors.gold, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  newText: { color: colors.bg, fontFamily: font.semibold, fontSize: 16 },
  intro: { color: colors.muted, fontFamily: font.regular, fontSize: 15, lineHeight: 21, marginVertical: 10 },
  hint: { color: colors.muted, fontFamily: font.regular, fontSize: 14, marginTop: 6 },
  section: { color: colors.text, fontFamily: font.display, fontSize: 19, marginTop: 16, marginBottom: 4 },
  row: { backgroundColor: colors.panel, borderRadius: 12, padding: 12, gap: 8 },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { color: colors.text, fontFamily: font.display, fontSize: 17 },
  sub: { color: colors.muted, fontFamily: font.regular, fontSize: 13 },
  count: { color: colors.muted, fontFamily: font.semibold, fontSize: 14, fontVariant: ['tabular-nums'] },
  bar: { height: 4, borderRadius: 2, backgroundColor: colors.track, overflow: 'hidden' },
  barFill: { height: 4, borderRadius: 2, backgroundColor: colors.gold },
  chip: { paddingHorizontal: 14, minHeight: 44, justifyContent: 'center', borderRadius: 18, backgroundColor: colors.bg },
  chipText: { color: colors.text, fontFamily: font.medium, fontSize: 15 },
  choice: { backgroundColor: colors.panel, borderRadius: 12, padding: 12, gap: 2, minHeight: 44, justifyContent: 'center' },
  search: { backgroundColor: colors.panel, color: colors.text, borderRadius: 10, paddingHorizontal: 12, minHeight: 44, fontFamily: font.regular, fontSize: 16 },
});
