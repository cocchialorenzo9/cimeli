import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors } from './theme';
import { font } from './typography';

export type SegmentOption<T extends string> = { value: T; label: string };

export function Segmented<T extends string>({ options, value, onChange }: { options: SegmentOption<T>[]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={styles.row} accessibilityRole="tablist">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} accessibilityRole="tab" accessibilityState={{ selected: on }} style={[styles.seg, on && styles.segOn]} onPress={() => onChange(o.value)}>
            <Text style={[styles.label, on && styles.labelOn]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', backgroundColor: colors.panel, borderRadius: 10, padding: 3 },
  seg: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 8 },
  segOn: { backgroundColor: colors.track },
  label: { color: colors.muted, fontFamily: font.semibold },
  labelOn: { color: colors.text, fontFamily: font.bold },
});
