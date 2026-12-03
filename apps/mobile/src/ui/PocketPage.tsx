import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { PAGE_SIZE, type Pocket } from '../dex/binders';
import { cardImageUri } from './images';
import { colors } from './theme';
import { font } from './typography';

/** Pocket aspect ratio of a card (63:88). */
export const POCKET_RATIO = 88 / 63;
export const PAGE_PADDING = 12;
export const POCKET_GAP = 8;

/** Width of one pocket for a page `pageWidth` wide (panel padding and gaps removed, three across). */
export const pocketWidth = (pageWidth: number) => Math.floor((pageWidth - PAGE_PADDING * 2 - POCKET_GAP * 2) / 3);

/**
 * One 3x3 binder page. Owned pockets show the card art; missing ones show the same art dimmed (25%) and desaturated, with the
 * card number, never a blank box. The tile under the art (track tint plus the number) is what shows while the art loads or offline,
 * so a pocket never changes size. Unused pockets of a last page are empty and inert, except `onEmptyPress` (picked binders).
 */
export function PocketPage({ pockets, width, onOpen, onEmptyPress, fillId, animate = true }: {
  pockets: Pocket[];
  width: number;
  onOpen: (p: Pocket) => void;
  onEmptyPress?: () => void;
  /** a pocket that was just filled (opened from the scan toast): its art fades in once; instant with Reduce Motion (`animate` false) */
  fillId?: string;
  animate?: boolean;
}) {
  const { t } = useTranslation();
  const w = pocketWidth(width);
  const h = Math.round(w * POCKET_RATIO);
  const cells: (Pocket | null)[] = Array.from({ length: PAGE_SIZE }, (_, i) => pockets[i] ?? null);
  const firstEmpty = cells.findIndex((c) => c === null);
  return (
    <View style={[styles.panel, { width }]}>
      {[0, 1, 2].map((r) => (
        <View key={r} style={styles.row}>
          {cells.slice(r * 3, r * 3 + 3).map((p, c) => {
            const i = r * 3 + c;
            if (!p) {
              const tappable = !!onEmptyPress && i === firstEmpty;
              return (
                <Pressable
                  key={i}
                  disabled={!tappable}
                  accessible={tappable}
                  accessibilityRole={tappable ? 'button' : undefined}
                  accessibilityLabel={tappable ? t('binder.pocketEmptyAdd') : undefined}
                  onPress={onEmptyPress}
                  style={[styles.pocket, styles.empty, { width: w, height: h }]}
                />
              );
            }
            return <PocketTile key={p.cardId} pocket={p} w={w} h={h} onOpen={onOpen} fill={animate && p.owned && p.cardId === fillId} />;
          })}
        </View>
      ))}
    </View>
  );
}

/**
 * One filled or ghost pocket. The number on the track tint shows only until the art has loaded (or when there is none): once the art
 * is there, a missing card's number is the pill on top, and the tile's own number would show through the 25% art as a double.
 */
function PocketTile({ pocket: p, w, h, onOpen, fill }: { pocket: Pocket; w: number; h: number; onOpen: (p: Pocket) => void; fill: boolean }) {
  const { t } = useTranslation();
  const [loaded, setLoaded] = useState(false);
  const uri = cardImageUri(p.imageUrl, 'low');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t(p.owned ? 'binder.pocketOwned' : 'binder.pocketMissing', { name: p.name, number: p.localId })}
      onPress={() => onOpen(p)}
      style={[styles.pocket, styles.tile, { width: w, height: h }]}
    >
      {!loaded && <Text style={styles.tileNumber}>{p.localId}</Text>}
      {uri && (
        <FadeIn on={fill}>
          {/* the filter goes on a plain View: on the expo-image view itself iOS ignored it and ghosts stayed in colour */}
          <View testID={p.owned ? undefined : 'ghost'} style={[StyleSheet.absoluteFill, !p.owned && styles.ghost]}>
            <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={120} onLoad={() => setLoaded(true)} accessibilityIgnoresInvertColors />
            {/* grey layer blended in "saturation" mode: strips the colour of the art under it */}
            {!p.owned && <View testID="desaturate" pointerEvents="none" style={styles.desaturate} />}
          </View>
        </FadeIn>
      )}
      {/* the pill carries the number once the art is up; before that (or offline) the tile's own number is the only one */}
      {!p.owned && loaded && <View style={styles.number} pointerEvents="none"><Text style={styles.numberText}>{p.localId}</Text></View>}
    </Pressable>
  );
}

/** 250ms fade from the ghost's 25% to full strength, once, when `on`. */
function FadeIn({ on, children }: { on: boolean; children: React.ReactNode }) {
  const v = useRef(new Animated.Value(on ? 0.25 : 1)).current;
  useEffect(() => { if (on) Animated.timing(v, { toValue: 1, duration: 250, useNativeDriver: true }).start(); }, [on, v]);
  return <Animated.View style={[StyleSheet.absoluteFill, { opacity: v }]}>{children}</Animated.View>;
}

const styles = StyleSheet.create({
  panel: { backgroundColor: colors.panel, borderRadius: 12, padding: PAGE_PADDING, gap: POCKET_GAP },
  row: { flexDirection: 'row', gap: POCKET_GAP },
  pocket: { borderRadius: 8, overflow: 'hidden' },
  tile: { backgroundColor: colors.track, alignItems: 'center', justifyContent: 'center' },
  tileNumber: { color: colors.muted, fontFamily: font.semibold, fontSize: 13, fontVariant: ['tabular-nums'] },
  empty: { backgroundColor: colors.bg },
  // 25% (desaturated by the overlay above: the `filter` style was ignored on the iOS image view) so a missing card is still recognisable
  ghost: { opacity: 0.25 },
  desaturate: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#808080', mixBlendMode: 'saturation' },
  number: { position: 'absolute', left: 0, right: 0, bottom: 4, alignItems: 'center' },
  numberText: { color: colors.text, fontFamily: font.semibold, fontSize: 11, fontVariant: ['tabular-nums'], backgroundColor: '#0C0B10B3', paddingHorizontal: 5, paddingVertical: 1, borderRadius: 4, overflow: 'hidden' },
});
