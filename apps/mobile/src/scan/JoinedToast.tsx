import type { TFunction } from 'i18next';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Binder } from '../dex/binders';
import { colors } from '../ui/theme';
import { font } from '../ui/typography';

/** The toast line after a scan: "Joined: <first binder> +N", or "Already in: ..." when the card was owned before. Tapping opens the first binder. */
export function joinedText(t: TFunction, binders: Binder[], wasOwned: boolean): string | null {
  if (binders.length === 0) return null;
  const rest = binders.length - 1;
  const key = wasOwned ? 'alreadyIn' : 'joined';
  return rest > 0 ? t(`binder.${key}More`, { first: binders[0].name, count: rest }) : t(`binder.${key}`, { first: binders[0].name });
}

export function JoinedToast({ binders, wasOwned, onOpen }: { binders: Binder[]; wasOwned: boolean; onOpen: (binder: Binder) => void }) {
  const { t } = useTranslation();
  const text = joinedText(t, binders, wasOwned);
  if (!text) return null;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={t('binder.openAt', { name: binders[0].name })} accessibilityLiveRegion="polite" hitSlop={8} onPress={() => onOpen(binders[0])} style={styles.toast}>
      <Text style={styles.text} numberOfLines={1}>{text}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  toast: { alignSelf: 'center', backgroundColor: colors.good, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 6, maxWidth: '100%' },
  text: { color: colors.bg, fontSize: 15, fontFamily: font.bold },
});
