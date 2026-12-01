import { Image } from 'expo-image';
import type { TFunction } from 'i18next';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { getCardDetail, readCard, type CardDetail, type PriceLine } from '../catalog/detail';
import { tcgdexFetch, type FetchJson } from '../catalog/tcgdex';
import { copiesOf, type OwnedCopy } from '../dex/dex';
import type { Lang } from '../db/schema';
import type { Db } from '../db/types';
import { cardImageUri } from '../ui/images';
import { colors } from '../ui/theme';

const money = (amount: number, unit: string, locale: string) => {
  try { return new Intl.NumberFormat(locale, { style: 'currency', currency: unit }).format(amount); } catch { return `${amount.toFixed(2)} ${unit}`; }
};

export function CardPageScreen({ db, cardId, lang, fetchJson = tcgdexFetch, refreshKey = 0 }: { db: Db; cardId: string; lang: Lang; fetchJson?: FetchJson; refreshKey?: number }) {
  const { t, i18n } = useTranslation();
  const [card, setCard] = useState<CardDetail | null | undefined>(undefined);
  const [copies, setCopies] = useState<OwnedCopy[]>([]);

  useEffect(() => {
    let live = true;
    (async () => {
      const [cached, mine] = await Promise.all([readCard(db, cardId, lang), copiesOf(db, cardId)]);
      if (!live) return;
      setCard(cached);
      setCopies(mine);
      const fresh = await getCardDetail(db, cardId, lang, fetchJson); // background refresh; the cached card is already on screen
      if (live && fresh) setCard(fresh);
    })();
    return () => { live = false; };
  }, [db, cardId, lang, refreshKey]);

  if (card === undefined) return <View style={styles.root} />;
  if (card === null) return <View style={styles.root}><Text style={styles.muted}>{t('card.notFound')}</Text></View>;

  const uri = cardImageUri(card.imageUrl, 'high');
  const locale = i18n.language;
  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      {uri && <Image source={{ uri }} style={styles.art} contentFit="contain" transition={150} accessibilityIgnoresInvertColors />}
      <Text style={styles.name}>{card.name}</Text>
      <Row label={t('card.set')} value={card.setId} />
      <Row label={t('card.number')} value={card.localId} />
      {card.illustrator && <Row label={t('card.illustrator')} value={card.illustrator} />}
      {card.rarity && <Row label={t('card.rarity')} value={card.rarity} />}
      {card.variants.length > 0 && (
        <View style={styles.chips}>
          {card.variants.map((v) => <Text key={v} style={styles.chip}>{t(`variant.${v}`)}</Text>)}
        </View>
      )}
      <Text style={styles.price}>{card.fetchedAt == null ? t('card.offline') : priceText(card.price, t, locale)}</Text>
      <Text style={styles.section}>{t('card.copies')}</Text>
      {copies.length === 0 ? (
        <Text style={styles.muted}>{t('card.noCopies')}</Text>
      ) : (
        copies.map((c) => <Text key={c.id} style={styles.copy}>{t('card.copyLine', { quantity: c.quantity, variant: t(`variant.${c.variant}`, { defaultValue: c.variant }), language: c.language.toUpperCase() })}</Text>)
      )}
    </ScrollView>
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
  content: { padding: 16, gap: 8 },
  art: { width: '100%', aspectRatio: 0.72, marginBottom: 8 },
  name: { color: colors.text, fontSize: 24, fontWeight: '700' },
  row: { flexDirection: 'row', justifyContent: 'space-between' },
  label: { color: colors.muted, fontSize: 15 },
  value: { color: colors.text, fontSize: 15, flexShrink: 1, textAlign: 'right' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 4 },
  chip: { color: colors.bg, backgroundColor: colors.gold, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, overflow: 'hidden', fontWeight: '600' },
  price: { color: colors.gold, fontSize: 14, marginTop: 8 },
  section: { color: colors.gold, fontSize: 18, fontWeight: '700', marginTop: 16 },
  copy: { color: colors.text, fontSize: 16 },
  muted: { color: colors.muted, fontSize: 15 },
});
