import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from './theme';
import { font } from './typography';

/**
 * The chip of the Sets series bar and the Cards filter bar: panel fill, white when selected (gold is not used on chips), 44pt tall.
 * With `onClear` the selected chip carries an x that clears it; the label wraps instead of truncating.
 */
export function Chip({ label, on, onPress, onClear, clearLabel, accessibilityLabel }: {
  label: string;
  on: boolean;
  onPress: () => void;
  onClear?: () => void;
  clearLabel?: string;
  accessibilityLabel?: string;
}) {
  return (
    <View style={[styles.chip, on && styles.chipOn]}>
      <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} accessibilityLabel={accessibilityLabel} onPress={onPress} style={[styles.main, on && onClear && styles.mainWithX]}>
        <Text style={[styles.text, on && styles.textOn]}>{label}</Text>
      </Pressable>
      {on && onClear && (
        <Pressable accessibilityRole="button" accessibilityLabel={clearLabel} onPress={onClear} style={styles.x}>
          <Text style={styles.xText}>✕</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', minHeight: 44, borderRadius: 22, backgroundColor: colors.panel, maxWidth: 300 },
  chipOn: { backgroundColor: colors.text },
  main: { minHeight: 44, paddingHorizontal: 16, justifyContent: 'center', flexShrink: 1 },
  mainWithX: { paddingRight: 4 },
  text: { color: colors.text, fontSize: 15, fontFamily: font.medium },
  textOn: { color: colors.bg, fontFamily: font.bold },
  x: { width: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  xText: { color: colors.bg, fontSize: 14, fontFamily: font.bold },
});
