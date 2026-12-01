import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { cardImageUri } from './images';
import { colors } from './theme';
import { font } from './typography';

/** A card in a set grid: the reference picture, dimmed until owned, with a quantity badge. */
export function CardTile({ localId, name, imageUrl, quantity, onPress }: { localId: string; name: string; imageUrl: string | null; quantity: number; onPress: () => void }) {
  const uri = cardImageUri(imageUrl, 'low');
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={`${localId} ${name}`} style={styles.tile} onPress={onPress}>
      <View style={[styles.art, quantity === 0 && styles.dim]}>
        {uri ? (
          <Image source={{ uri }} style={styles.img} contentFit="cover" transition={120} accessibilityIgnoresInvertColors />
        ) : (
          <View style={styles.noImg}><Text style={styles.noImgText} numberOfLines={3}>{name}</Text></View>
        )}
      </View>
      <Text style={styles.num} numberOfLines={1}>{localId}</Text>
      {quantity > 0 && <View style={styles.badge}><Text style={styles.badgeText}>{`×${quantity}`}</Text></View>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: { flex: 1, aspectRatio: 0.72 },
  art: { flex: 1, borderRadius: 8, overflow: 'hidden', backgroundColor: colors.panel },
  dim: { opacity: 0.3 },
  img: { width: '100%', height: '100%' },
  noImg: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 6 },
  noImgText: { color: colors.muted, fontFamily: font.regular, fontSize: 12, textAlign: 'center' },
  num: { color: colors.muted, fontFamily: font.regular, fontSize: 11, textAlign: 'center', marginTop: 2 },
  badge: { position: 'absolute', top: 4, right: 4, backgroundColor: colors.gold, borderRadius: 10, paddingHorizontal: 6, paddingVertical: 1 },
  badgeText: { color: colors.bg, fontSize: 12, fontFamily: font.bold },
});
