import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Animated, LayoutAnimation, PanResponder, StyleSheet, View } from 'react-native';
import Svg, { Line } from 'react-native-svg';
import { colors } from './theme';

/** Moves one item to another index (clamped). */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(Math.max(0, Math.min(list.length - 1, to)), 0, item);
  return next;
}

/**
 * A short list of fixed-height rows reordered by dragging the grip on each row (React Native's PanResponder, so no
 * gesture library). While a row is held it floats under the finger and the others slide to make room; the new order
 * is reported on release. VoiceOver gets "move up" / "move down" actions on each row instead of the drag.
 */
export function ReorderList<T extends string>({ items, rowHeight = 52, onReorder, onDragging, renderRow, labels }: {
  items: T[];
  rowHeight?: number;
  onReorder: (next: T[]) => void;
  /** true while a row is held: lets a parent ScrollView stop scrolling */
  onDragging?: (dragging: boolean) => void;
  renderRow: (item: T) => ReactNode;
  labels: { grip: (item: T) => string; moveUp: string; moveDown: string };
}) {
  const [drag, setDrag] = useState<{ from: number; to: number } | null>(null);
  const dy = useRef(new Animated.Value(0)).current;
  const live = useRef({ items, drag, rowHeight, onReorder, onDragging });
  live.current = { items, drag, rowHeight, onReorder, onDragging };

  useEffect(() => { if (!drag) dy.setValue(0); }, [drag, dy]);

  const responders = useMemo(
    () =>
      items.map((_, index) =>
        PanResponder.create({
          onStartShouldSetPanResponder: () => true,
          onMoveShouldSetPanResponder: () => true,
          onPanResponderTerminationRequest: () => false,
          onPanResponderGrant: () => {
            dy.setValue(0);
            setDrag({ from: index, to: index });
            live.current.onDragging?.(true);
          },
          onPanResponderMove: (_e, g) => {
            const { items: list, rowHeight: h } = live.current;
            const min = -index * h;
            const max = (list.length - 1 - index) * h;
            const y = Math.max(min, Math.min(max, g.dy));
            dy.setValue(y);
            const to = Math.max(0, Math.min(list.length - 1, Math.round(index + y / h)));
            setDrag((d) => {
              if (!d || d.to === to) return d;
              LayoutAnimation.configureNext(LayoutAnimation.create(160, 'easeOut', 'opacity'));
              return { from: d.from, to };
            });
          },
          onPanResponderRelease: () => finish(),
          onPanResponderTerminate: () => finish(),
        }),
      ),
    // rebuilt when the number of rows changes; everything else is read through `live`
    [items.length],
  );

  function finish() {
    const { items: list, drag: d, onReorder: report, onDragging: dragging } = live.current;
    setDrag(null);
    dragging?.(false);
    if (d && d.from !== d.to) report(moveItem(list, d.from, d.to));
  }

  /** Where row `i` sits while another row is held. */
  const slot = (i: number) => {
    if (!drag || i === drag.from) return i;
    if (drag.from < drag.to && i > drag.from && i <= drag.to) return i - 1;
    if (drag.from > drag.to && i < drag.from && i >= drag.to) return i + 1;
    return i;
  };

  return (
    <View style={{ height: items.length * rowHeight }}>
      {items.map((item, i) => {
        const held = drag?.from === i;
        return (
          <Animated.View
            key={item}
            accessible
            accessibilityActions={[
              ...(i > 0 ? [{ name: 'moveUp', label: labels.moveUp }] : []),
              ...(i < items.length - 1 ? [{ name: 'moveDown', label: labels.moveDown }] : []),
            ]}
            onAccessibilityAction={(e) => onReorder(moveItem(items, i, e.nativeEvent.actionName === 'moveUp' ? i - 1 : i + 1))}
            testID={`reorder-${item}`}
            style={[
              styles.row,
              { height: rowHeight, top: (held ? i : slot(i)) * rowHeight },
              slot(i) > 0 && !held && styles.line,
              held && [styles.held, { transform: [{ translateY: dy }] }],
            ]}
          >
            <View {...responders[i]?.panHandlers} accessibilityLabel={labels.grip(item)} hitSlop={8} style={styles.grip}>
              <Svg width={18} height={14} viewBox="0 0 18 14">
                {[1, 7, 13].map((y) => <Line key={y} x1={1} y1={y} x2={17} y2={y} stroke={held ? colors.text : colors.muted} strokeWidth={1.8} strokeLinecap="round" />)}
              </Svg>
            </View>
            <View style={styles.content}>{renderRow(item)}</View>
          </Animated.View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { position: 'absolute', left: 0, right: 0, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.panel },
  line: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.track },
  held: { zIndex: 10, backgroundColor: colors.track, borderRadius: 10, shadowColor: '#000', shadowOpacity: 0.45, shadowRadius: 12, shadowOffset: { width: 0, height: 6 } },
  grip: { width: 48, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'center' },
  content: { flex: 1, alignSelf: 'stretch' },
});
