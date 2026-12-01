import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { colors } from './theme';
import { font } from './typography';

/** Progress ring: owned / total, with the whole-number percentage in the middle. */
export function CompletionRing({ owned, total, size = 44 }: { owned: number; total: number; size?: number }) {
  const stroke = 4;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const ratio = total > 0 ? Math.min(1, owned / total) : 0;
  return (
    <View style={{ width: size, height: size }} accessibilityLabel={`${owned} / ${total}`}>
      <Svg width={size} height={size}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.track} strokeWidth={stroke} fill="none" />
        {ratio > 0 && (
          <Circle
            cx={size / 2} cy={size / 2} r={r} stroke={colors.gold} strokeWidth={stroke} fill="none"
            strokeDasharray={`${c * ratio} ${c}`} strokeLinecap="round" transform={`rotate(-90 ${size / 2} ${size / 2})`}
          />
        )}
      </Svg>
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        <Text style={styles.pct}>{Math.floor(ratio * 100)}%</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({ pct: { flex: 1, textAlign: 'center', textAlignVertical: 'center', lineHeight: 44, color: colors.text, fontSize: 11, fontFamily: font.bold } });
