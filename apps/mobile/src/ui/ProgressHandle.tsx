import { useEffect, useRef, useState } from 'react';
import { PanResponder, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { colors } from './theme';
import { font } from './typography';

export const HANDLE = 44;

/** Page index for a handle centre `x` on a track `width` wide holding `pages` pages. */
export function pageAt(x: number, width: number, pages: number): number {
  const span = Math.max(1, width - HANDLE);
  const t = Math.max(0, Math.min(1, (x - HANDLE / 2) / span));
  return Math.round(t * (pages - 1));
}

/**
 * The thin bar of a binder page: a white 44pt handle that sits on it showing the current page, with the gold fill running from the
 * left edge to the handle, so the gold follows it (how far through the binder you are). With one page there is no handle and the
 * fill shows owned progress (`ratio`) instead. The owned count is the text above the bar; a gauge for it is in TODOS.md.
 * Dragging the handle jumps through the pages; a bubble names the page under the finger.
 * For screen readers the handle is an adjustable control (increment / decrement move one page).
 */
export function ProgressHandle({ pages, page, ratio, onJump, onDragging, bubble, labels }: {
  pages: number;
  page: number;
  /** owned share, used for the fill only when there is a single page (no handle) */
  ratio: number;
  onJump: (page: number) => void;
  /** true while the handle is held: the screen turns off iOS swipe-back so a drag to the right does not leave the binder */
  onDragging?: (dragging: boolean) => void;
  /** text of the bubble while dragging, for a page index */
  bubble: (page: number) => string;
  labels: { name: string; value: string };
}) {
  const [width, setWidth] = useState(0);
  const [drag, setDrag] = useState<number | null>(null);
  const live = useRef({ page, pages, width, onJump, onDragging });
  live.current = { page, pages, width, onJump, onDragging };
  const startX = useRef(0);

  const centre = (p: number, w: number) => HANDLE / 2 + (pages > 1 ? (p / (pages - 1)) * Math.max(0, w - HANDLE) : 0);

  const responder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        const l = live.current;
        startX.current = HANDLE / 2 + (l.pages > 1 ? (l.page / (l.pages - 1)) * Math.max(0, l.width - HANDLE) : 0);
        setDrag(l.page);
        l.onDragging?.(true);
      },
      onPanResponderMove: (_e, g) => {
        const l = live.current;
        const next = pageAt(startX.current + g.dx, l.width, l.pages);
        setDrag(next);
        if (next !== l.page) l.onJump(next);
      },
      onPanResponderRelease: () => { setDrag(null); live.current.onDragging?.(false); },
      onPanResponderTerminate: () => { setDrag(null); live.current.onDragging?.(false); },
    }),
  ).current;

  useEffect(() => { if (pages <= 1) setDrag(null); }, [pages]);

  const shown = drag ?? page;
  const x = centre(shown, width);
  return (
    <View style={styles.wrap} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
      <View style={styles.rail}>
        {pages > 1 ? <View style={[styles.fill, { width: x }]} /> : ratio > 0 && <View style={[styles.fill, { width: `${Math.min(100, Math.max(2, ratio * 100))}%` }]} />}
      </View>
      {pages > 1 && (
        <>
          {drag !== null && (
            <View pointerEvents="none" style={[styles.bubble, { left: Math.max(0, Math.min(width - 150, x - 75)) }]}>
              <Text style={styles.bubbleText}>{bubble(drag)}</Text>
            </View>
          )}
          <View
            testID="progress-handle"
            {...responder.panHandlers}
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel={labels.name}
            accessibilityValue={{ text: labels.value }}
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            onAccessibilityAction={(e) => {
              const d = e.nativeEvent.actionName === 'increment' ? 1 : -1;
              onJump(Math.max(0, Math.min(pages - 1, page + d)));
            }}
            style={[styles.handle, { left: x - HANDLE / 2 }]}
          >
            <Text style={styles.handleText}>{shown + 1}</Text>
          </View>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  // inset from the screen edge: a handle on the first page would otherwise sit inside iOS's swipe-back zone and a drag would leave the binder
  wrap: { height: HANDLE, justifyContent: 'center', marginHorizontal: 12 },
  rail: { height: 4, borderRadius: 2, backgroundColor: colors.track, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2, backgroundColor: colors.gold },
  handle: { position: 'absolute', top: 0, width: HANDLE, height: HANDLE, borderRadius: HANDLE / 2, backgroundColor: colors.text, borderWidth: 2, borderColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  handleText: { color: colors.bg, fontFamily: font.bold, fontSize: 15, fontVariant: ['tabular-nums'] },
  bubble: { position: 'absolute', top: -34, width: 150, alignItems: 'center' },
  bubbleText: { color: colors.text, backgroundColor: colors.track, fontFamily: font.semibold, fontSize: 13, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, overflow: 'hidden' },
});
