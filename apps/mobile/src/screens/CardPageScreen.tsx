import { Image } from 'expo-image';
import type { TFunction } from 'i18next';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { getCardDetail, readCard, type CardDetail, type PriceLine } from '../catalog/detail';
import { getSetName } from '../catalog/sets';
import { tcgdexFetch, type FetchJson } from '../catalog/tcgdex';
import { bindersJoining, type Binder } from '../dex/binders';
import { copiesOf, removeOne, type OwnedCopy } from '../dex/dex';
import type { Lang } from '../db/schema';
import type { Db } from '../db/types';
import type { Match } from '../core/recognition/resolver';
import { ConfirmSheet } from '../scan/ConfirmSheet';
import { cardImageUri } from '../ui/images';
import { colors } from '../ui/theme';
import { font } from '../ui/typography';

const money = (amount: number, unit: string, locale: string) => {
  try { return new Intl.NumberFormat(locale, { style: 'currency', currency: unit }).format(amount); } catch { return `${amount.toFixed(2)} ${unit}`; }
};

const asMatch = (c: CardDetail): Match => ({
  cardId: c.cardId, setId: c.setId, localId: c.localId, name: c.name, imageUrl: c.imageUrl,
  displayLang: c.lang, enOnly: false, language: c.lang, variant: 'normal',
});

export function CardPageScreen({ db, cardId, lang, fetchJson = tcgdexFetch, refreshKey = 0, onOpenBinder }: { db: Db; cardId: string; lang: Lang; fetchJson?: FetchJson; refreshKey?: number; onOpenBinder?: (binderId: number) => void }) {
  const { t, i18n } = useTranslation();
  const [card, setCard] = useState<CardDetail | null | undefined>(undefined);
  const [setName, setSetName] = useState<string | null>(null);
  const [copies, setCopies] = useState<OwnedCopy[]>([]);
  const [adding, setAdding] = useState(false);
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [binders, setBinders] = useState<Binder[] | null>(null);

  const reloadCopies = useCallback(() => copiesOf(db, cardId).then(setCopies), [db, cardId]);

  useEffect(() => {
    let live = true;
    (async () => {
      const [cached, mine, joined] = await Promise.all([readCard(db, cardId, lang), copiesOf(db, cardId), bindersJoining(db, cardId)]);
      if (!live) return;
      setCard(cached);
      setCopies(mine);
      setBinders(joined);
      if (cached) getSetName(db, cached.setId, lang).then((n) => live && setSetName(n));
      const fresh = await getCardDetail(db, cardId, lang, fetchJson); // background refresh; the cached card is already on screen
      if (live && fresh) setCard(fresh);
    })();
    return () => { live = false; };
  }, [db, cardId, lang, refreshKey]);

  if (card === undefined) return <View style={styles.root} />;
  if (card === null) return <View style={styles.root}><Text style={styles.muted}>{t('card.notFound')}</Text></View>;

  const uri = cardImageUri(card.imageUrl, 'high');
  const locale = i18n.language;
  const line = (c: OwnedCopy) => t('card.copyLine', { quantity: c.quantity, variant: t(`variant.${c.variant}`, { defaultValue: c.variant }), language: c.language.toUpperCase() });
  const takeOne = async (c: OwnedCopy) => {
    if (c.quantity <= 1 && confirmId !== c.id) { setConfirmId(c.id); return; }
    setConfirmId(null);
    await removeOne(db, c.id);
    await reloadCopies();
  };

  return (
    <View style={styles.root}>
      <ScrollView style={styles.root} contentContainerStyle={styles.content}>
        {uri && <Image source={{ uri }} style={styles.art} contentFit="contain" transition={150} accessibilityIgnoresInvertColors />}
        <Text style={styles.name}>{card.name}</Text>

        <Text style={styles.section}>{t('card.copies')}</Text>
        {copies.length === 0 && <Text style={styles.muted}>{t('card.noCopies')}</Text>}
        {copies.map((c) => (
          <View key={c.id}>
            <View style={styles.copyRow}>
              <Text style={styles.copy}>{line(c)}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={t('card.removeOne', { line: line(c) })} hitSlop={8} style={styles.minus} onPress={() => takeOne(c)}>
                <Text style={styles.minusText}>−</Text>
              </Pressable>
            </View>
            {confirmId === c.id && (
              <View style={styles.confirm}>
                <Text style={styles.copy}>{t('card.removeLast')}</Text>
                <View style={styles.confirmButtons}>
                  <Pressable accessibilityRole="button" style={styles.keep} onPress={() => setConfirmId(null)}><Text style={styles.keepText}>{t('card.keep')}</Text></Pressable>
                  <Pressable accessibilityRole="button" style={styles.remove} onPress={() => takeOne(c)}><Text style={styles.removeText}>{t('card.remove')}</Text></Pressable>
                </View>
              </View>
            )}
          </View>
        ))}
        <Pressable accessibilityRole="button" style={[styles.addBtn, copies.length > 0 && styles.addBtnQuiet]} onPress={() => setAdding(true)}>
          <Text style={[styles.addText, copies.length > 0 && styles.addTextQuiet]}>{t('card.add')}</Text>
        </Pressable>

        {binders && (
          <>
            <Text style={styles.section}>{t('binder.inBinders')}</Text>
            {binders.length === 0 ? <Text style={styles.muted}>{t('binder.notInBinder')}</Text> : (
              <View style={styles.chips}>
                {binders.map((b) => (
                  <Pressable key={b.id} accessibilityRole="button" accessibilityLabel={t('binder.openAt', { name: b.name })} onPress={() => onOpenBinder?.(b.id)} style={styles.binderChip}>
                    <Text style={styles.binderChipText}>{b.name}</Text>
                  </Pressable>
                ))}
              </View>
            )}
          </>
        )}

        <View style={styles.details}>
          <Row label={t('card.set')} value={setName ? `${setName} · ${card.setId}` : card.setId} />
          <Row label={t('card.number')} value={card.localId} />
          {card.illustrator && <Row label={t('card.illustrator')} value={card.illustrator} />}
          {card.rarity && <Row label={t('card.rarity')} value={card.rarity} />}
        </View>
        {card.variants.length > 0 && (
          <View style={styles.chips}>
            {card.variants.map((v) => <Text key={v} style={styles.chip}>{t(`variant.${v}`)}</Text>)}
          </View>
        )}
        <Text style={styles.price}>{card.fetchedAt == null ? t('card.offline') : priceText(card.price, t, locale)}</Text>
      </ScrollView>
      {adding && (
        <ConfirmSheet
          db={db}
          identification={{ kind: 'accepted', match: asMatch(card) }}
          scanNext={false}
          fetchJson={fetchJson}
          onClose={() => setAdding(false)}
          onAdded={() => { setAdding(false); reloadCopies(); }}
        />
      )}
    </View>
  );
}

function priceText(p: PriceLine | null, t: TFunction, locale: string) {
  if (!p) return t('card.noPrice');
  const date = p.updated ? p.updated.slice(0, 10) : '–';
  return p.low != null
    ? t('card.price', { trend: money(p.trend, p.unit, locale), low: money(p.low, p.unit, locale), date })
    : t('card.priceNoLow', { trend: money(p.trend, p.unit, locale), date });
}

const Row = ({ label, value }: { label: string; value: string }) => (
  <View style={styles.row}><Text style={styles.label}>{label}</Text><Text style={styles.value}>{value}</Text></View>
);

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, gap: 8, paddingBottom: 40 },
  art: { width: '100%', aspectRatio: 0.72, marginBottom: 8 },
  name: { color: colors.text, fontSize: 24, fontFamily: font.bold },
  details: { gap: 8, marginTop: 16 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  label: { color: colors.muted, fontFamily: font.regular, fontSize: 15 },
  value: { color: colors.text, fontFamily: font.regular, fontSize: 15, flexShrink: 1, textAlign: 'right' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  chip: { color: colors.muted, borderColor: colors.track, borderWidth: 1, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, overflow: 'hidden', fontFamily: font.semibold },
  price: { color: colors.muted, fontFamily: font.regular, fontSize: 14, marginTop: 8 },
  section: { color: colors.text, fontSize: 19, fontFamily: font.display, marginTop: 8 },
  copyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 },
  copy: { color: colors.text, fontFamily: font.regular, fontSize: 16 },
  minus: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.panel, alignItems: 'center', justifyContent: 'center' },
  minusText: { color: colors.text, fontSize: 22, fontFamily: font.semibold, marginTop: -2 },
  confirm: { backgroundColor: colors.panel, borderRadius: 12, padding: 12, gap: 10, marginTop: 4 },
  confirmButtons: { flexDirection: 'row', gap: 8 },
  keep: { flex: 1, borderRadius: 10, paddingVertical: 12, alignItems: 'center', backgroundColor: colors.track },
  keepText: { color: colors.text, fontFamily: font.bold },
  remove: { flex: 1, borderRadius: 10, paddingVertical: 12, alignItems: 'center', backgroundColor: colors.danger },
  removeText: { color: colors.bg, fontFamily: font.bold },
  addBtn: { marginTop: 8, borderRadius: 12, paddingVertical: 14, alignItems: 'center', backgroundColor: colors.gold },
  addBtnQuiet: { backgroundColor: colors.panel },
  addText: { color: colors.bg, fontSize: 16, fontFamily: font.bold },
  addTextQuiet: { color: colors.text },
  muted: { color: colors.muted, fontFamily: font.regular, fontSize: 15 },
  binderChip: { minHeight: 44, paddingHorizontal: 14, justifyContent: 'center', borderRadius: 18, backgroundColor: colors.panel },
  binderChipText: { color: colors.text, fontFamily: font.medium, fontSize: 15 },
});
