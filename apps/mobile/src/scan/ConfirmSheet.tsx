import { Image } from 'expo-image';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { getCardDetail, type CardDetail } from '../catalog/detail';
import { getSetName, searchCards, type CardHit } from '../catalog/sets';
import { tcgdexFetch, type FetchJson } from '../catalog/tcgdex';
import type { Db } from '../db/types';
import { addCopy, copiesOf, type OwnedCopy } from '../dex/dex';
import { getCardLangs } from '../dex/prefs';
import type { Lang } from '../db/schema';
import { recordScan } from '../dex/scans';
import type { Identification, Match } from '../core/recognition/resolver';
import { prefillVariant, type Variant } from '../core/recognition/variants';
import { cardImageUri } from '../ui/images';
import { colors } from '../ui/theme';
import { font } from '../ui/typography';

const ALL_VARIANTS: Variant[] = ['normal', 'holo', 'reverse'];

const matchFromHit = (h: CardHit): Match => ({
  cardId: h.id, setId: h.setId, localId: h.localId, name: h.name, imageUrl: h.imageUrl,
  displayLang: h.lang, enOnly: false, language: h.lang, variant: 'normal',
});

/**
 * The "Is this:" confirmation. One identified card goes straight to the question; several candidates
 * are listed first; nothing identified (or "not this one") falls back to manual search. History is written only on Add.
 */
export function ConfirmSheet({ db, identification, manual = false, scanNext: showScanNext = true, fetchJson = tcgdexFetch, onClose, onAdded }: {
  db: Db;
  identification: Identification;
  /** opened from "Search by name or number", not from a scan */
  manual?: boolean;
  /** offer "Add + scan next" (the Scan tab); the card page adds one card and stays */
  scanNext?: boolean;
  fetchJson?: FetchJson;
  onClose: () => void;
  /** the card was saved; `scanNext` is true for "Add + scan next" */
  onAdded: (scanNext: boolean, card: Match, info: { wasOwned: boolean }) => void;
}) {
  const { t } = useTranslation();
  const candidates = identification.kind === 'candidates' ? identification.matches : [];
  const [selected, setSelected] = useState<Match | null>(identification.kind === 'accepted' ? identification.match : null);
  const [variant, setVariant] = useState<Variant>(selected?.variant ?? 'normal');
  const touched = useRef(false);
  const [detail, setDetail] = useState<CardDetail | null>(null);
  const [setName, setSetName] = useState<string | null>(null);
  const [dupe, setDupe] = useState<{ existing: OwnedCopy; scanNext: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<CardHit[] | null>(null);
  const [langs, setLangs] = useState<Lang[] | null>(null);
  useEffect(() => { getCardLangs(db).then(setLangs); }, [db]);

  useEffect(() => {
    setDupe(null);
    setFailed(false);
    setDetail(null);
    touched.current = false;
    if (!selected) return;
    setVariant(selected.variant);
    let live = true;
    getSetName(db, selected.setId, selected.displayLang).then((n) => live && setSetName(n));
    // background: fills in the variants TCGdex lists; Add never waits for it
    getCardDetail(db, selected.cardId, selected.displayLang, fetchJson).then((d) => {
      if (!live || !d) return;
      setDetail(d);
      setVariant((v) => (touched.current || d.variants.length === 0 || d.variants.includes(v) ? v : prefillVariant(d.variants, null)));
    });
    return () => { live = false; };
  }, [selected?.cardId, selected?.displayLang]);

  useEffect(() => {
    let live = true;
    if (!langs) return;
    searchCards(db, query, 30, langs).then((h) => live && setHits(query.trim() ? h : null));
    return () => { live = false; };
  }, [query, langs]);

  const add = async (scanNext: boolean, confirmDuplicate = false) => {
    if (!selected || busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const wasOwned = (await copiesOf(db, selected.cardId)).length > 0;
      const r = await addCopy(db, { cardId: selected.cardId, language: selected.language, variant }, { confirmDuplicate });
      if (r.kind === 'duplicate') { setDupe({ existing: r.existing, scanNext }); return; }
      await recordScan(db, { cardId: selected.cardId, candidates: candidates.map((c) => c.cardId), language: selected.language, addedToDex: true });
      onAdded(scanNext, selected, { wasOwned });
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  // a stable source object: the sheet re-renders often while it settles, and a new object each time restarts the image load
  const artUri = selected ? cardImageUri(selected.imageUrl, 'high') : null;
  const artSource = useMemo(() => (artUri ? { uri: artUri } : undefined), [artUri]);
  const options: Variant[] = detail && detail.variants.length > 0 ? detail.variants : ALL_VARIANTS.includes(variant) ? ALL_VARIANTS : [...ALL_VARIANTS, variant];
  const title = selected ? t('scan.isThis') : identification.kind === 'candidates' ? t('scan.pickOne') : manual ? t('scan.findCard') : t('scan.notIdentified');

  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t('scan.close')} />
      <View style={styles.sheet}>
        <View style={styles.head}>
          <Text style={styles.title}>{title}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={t('scan.close')} hitSlop={12} onPress={onClose}><Text style={styles.x}>✕</Text></Pressable>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>
          {selected ? (
            <>
              <View style={styles.card}>
                {artSource ? <Image source={artSource} style={styles.art} contentFit="contain" accessibilityIgnoresInvertColors /> : <View style={[styles.art, styles.noArt]}><Text style={styles.meta}>{selected.localId}</Text></View>}
                <View style={styles.info}>
                  <Text style={styles.name}>{selected.name}</Text>
                  <Text style={styles.meta}>{setName ?? selected.setId}</Text>
                  <Text style={styles.meta}>{`${selected.setId} · ${selected.localId} · ${selected.language.toUpperCase()}`}</Text>
                  {selected.enOnly && <Text style={styles.tag}>{t('scan.enOnly')}</Text>}
                  {!detail && <ActivityIndicator color={colors.gold} style={styles.spin} />}
                </View>
              </View>
              <Text style={styles.label}>{t('scan.variant')}</Text>
              <View style={styles.chips}>
                {options.map((v) => (
                  <Pressable key={v} accessibilityRole="button" accessibilityState={{ selected: v === variant }} style={[styles.chip, v === variant && styles.chipOn]} onPress={() => { touched.current = true; setVariant(v); setDupe(null); }}>
                    <Text style={[styles.chipText, v === variant && styles.chipTextOn]}>{t(`variant.${v}`)}</Text>
                  </Pressable>
                ))}
              </View>
              {dupe ? (
                <View style={styles.dupe}>
                  <Text style={styles.name}>{t('scan.alreadyHave', { quantity: dupe.existing.quantity })}</Text>
                  <View style={styles.buttons}>
                    <Button label={t('scan.addAnother')} primary onPress={() => add(dupe.scanNext, true)} />
                    <Button label={t('scan.cancel')} onPress={() => setDupe(null)} />
                  </View>
                </View>
              ) : (
                <View style={styles.buttons}>
                  {showScanNext && <Button label={t('scan.addNext')} primary onPress={() => add(true)} disabled={busy} />}
                  <Button label={t('scan.add')} primary={!showScanNext} onPress={() => add(false)} disabled={busy} />
                </View>
              )}
              {failed && <Text style={styles.error}>{t('scan.error')}</Text>}
              {showScanNext && <Pressable accessibilityRole="button" onPress={() => setSelected(null)}><Text style={styles.link}>{t('scan.notThis')}</Text></Pressable>}
            </>
          ) : (
            <>
              {candidates.map((m) => <Row key={`${m.cardId}-${m.displayLang}`} name={m.name} sub={`${m.setId} · ${m.localId} · ${m.language.toUpperCase()}`} image={m.imageUrl} onPress={() => setSelected(m)} />)}
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder={t('scan.search')}
                placeholderTextColor={colors.muted}
                style={styles.search}
                autoCorrect={false}
                autoCapitalize="none"
              />
              {hits?.map((h) => <Row key={`${h.id}-${h.lang}`} name={h.name} sub={`${h.setId} · ${h.localId} · ${h.lang.toUpperCase()}`} image={h.imageUrl} onPress={() => setSelected(matchFromHit(h))} />)}
              {hits && hits.length === 0 && <Text style={styles.meta}>{t('scan.noResults')}</Text>}
            </>
          )}
        </ScrollView>
      </View>
    </View>
  );
}

function Row({ name, sub, image, onPress }: { name: string; sub: string; image: string | null; onPress: () => void }) {
  const uri = cardImageUri(image, 'low');
  const source = useMemo(() => (uri ? { uri } : undefined), [uri]);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${name} ${sub}`} style={styles.row} onPress={onPress}>
      {source ? <Image source={source} style={styles.thumb} contentFit="cover" accessibilityIgnoresInvertColors /> : <View style={styles.thumb} />}
      <View style={styles.info}><Text style={styles.name} numberOfLines={2}>{name}</Text><Text style={styles.meta}>{sub}</Text></View>
    </Pressable>
  );
}

const Button = ({ label, onPress, primary, disabled }: { label: string; onPress: () => void; primary?: boolean; disabled?: boolean }) => (
  <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress} style={[styles.btn, primary && styles.btnPrimary, disabled && { opacity: 0.5 }]}>
    <Text style={[styles.btnText, primary && styles.btnTextPrimary]}>{label}</Text>
  </Pressable>
);

const styles = StyleSheet.create({
  wrap: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, justifyContent: 'flex-end' },
  sheet: { backgroundColor: colors.bg, borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '82%', borderTopWidth: 1, borderColor: colors.panel },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, paddingBottom: 4 },
  title: { color: colors.text, fontSize: 22, fontFamily: font.display },
  x: { color: colors.muted, fontFamily: font.regular, fontSize: 20 },
  body: { padding: 16, gap: 10, paddingBottom: 36 },
  card: { flexDirection: 'row', gap: 14 },
  art: { width: 120, height: 168 },
  noArt: { backgroundColor: colors.panel, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  info: { flex: 1, gap: 3 },
  name: { color: colors.text, fontSize: 18, fontFamily: font.bold },
  meta: { color: colors.muted, fontFamily: font.regular, fontSize: 14 },
  tag: { color: colors.bg, backgroundColor: colors.gold, alignSelf: 'flex-start', fontSize: 11, fontFamily: font.bold, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4, overflow: 'hidden', marginTop: 4 },
  spin: { alignSelf: 'flex-start', marginTop: 8 },
  label: { color: colors.muted, fontFamily: font.regular, fontSize: 13, marginTop: 4 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 16, backgroundColor: colors.panel },
  chipOn: { backgroundColor: colors.gold },
  chipText: { color: colors.muted, fontFamily: font.semibold },
  chipTextOn: { color: colors.bg },
  buttons: { gap: 8, marginTop: 6 },
  btn: { borderRadius: 12, paddingVertical: 14, alignItems: 'center', backgroundColor: colors.panel },
  btnPrimary: { backgroundColor: colors.gold },
  btnText: { color: colors.text, fontSize: 16, fontFamily: font.bold },
  btnTextPrimary: { color: colors.bg },
  dupe: { backgroundColor: colors.panel, borderRadius: 12, padding: 12, gap: 6, marginTop: 6 },
  error: { color: '#F87171', fontFamily: font.regular, fontSize: 14 },
  link: { color: colors.gold, textAlign: 'center', paddingVertical: 8, fontFamily: font.regular, fontSize: 15 },
  search: { backgroundColor: colors.panel, color: colors.text, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, fontFamily: font.regular, fontSize: 16 },
  row: { flexDirection: 'row', gap: 12, alignItems: 'center', paddingVertical: 4 },
  thumb: { width: 48, height: 67, borderRadius: 4, backgroundColor: colors.panel },
});
