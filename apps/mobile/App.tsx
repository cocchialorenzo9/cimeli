import { useEffect, useMemo, useRef, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, Text, View } from 'react-native';
import { Camera, useCameraDevice, useCameraPermission } from 'react-native-vision-camera';
import { useOcrOutput, type OcrFrame } from './src/recognition/OcrRecognizer';
import { padNumber, readFrame } from './src/recognition/resolve';
import { createStabilizer } from './src/recognition/stabilizer';
import { guideRect, linesInside, roiOf, viewToImage, type OcrLine, type Size } from './src/recognition/roi';
import { lookupCard, type CardInfo } from './src/catalog/lookup';
import jaSets from './src/recognition/jaSets.json';

export default function App() {
  const { hasPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice('back');
  const [view, setView] = useState<Size>({ w: 1, h: 1 });
  const [strip, setStrip] = useState<OcrLine[]>([]);
  const [imageSize, setImageSize] = useState<Size | null>(null);
  const stab = useRef(createStabilizer()).current;
  const [stable, setStable] = useState<ReturnType<typeof stab.push>>(null);
  const [card, setCard] = useState<CardInfo | null>(null);
  const viewRef = useRef(view);
  viewRef.current = view;

  useEffect(() => {
    if (!hasPermission) requestPermission();
  }, [hasPermission]);

  const [debug, setDebug] = useState('waiting for first frame');
  const { output } = useOcrOutput((f: OcrFrame) => {
    const img = f.image;
    setDebug(`lines ${f.lines.length} | image ${img ? img.w + 'x' + img.h : 'UNKNOWN'} | view ${Math.round(viewRef.current.w)}x${Math.round(viewRef.current.h)}`);
    // identity comes from the whole frame, voted over time; the corner strip below is only a debug view
    setStable(stab.push(readFrame(f.text, jaSets), Date.now()));
    if (!img) return;
    setImageSize(img);
    const m = viewToImage(viewRef.current, img);
    setStrip(linesInside(f.lines, roiOf(m.toImage(guideRect(viewRef.current))), 6));
  }, (e) => setDebug('OCR error: ' + e.message));

  const cardKey = stable?.setId ? `${stable.setId}-${stable.number}` : null;
  useEffect(() => {
    setCard(null);
    if (!stable?.setId) return;
    let live = true;
    lookupCard(stable.setId, stable.number).then((c) => live && setCard(c));
    return () => { live = false; };
  }, [cardKey]);

  const guide = useMemo(() => guideRect(view), [view]);
  const toView = useMemo(() => (imageSize ? viewToImage(view, imageSize).toView : null), [view, imageSize]);
  const stripView = useMemo(() => {
    if (!imageSize) return null;
    const m = viewToImage(view, imageSize);
    return m.toView(roiOf(m.toImage(guide)));
  }, [view, imageSize, guide]);

  const onLayout = (e: LayoutChangeEvent) => setView({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });

  if (!hasPermission) return <Centered text="Camera permission needed" />;
  if (device == null) return <Centered text="No camera device" />;

  const code = stable;
  return (
    <View style={styles.root} onLayout={onLayout}>
      <Camera style={StyleSheet.absoluteFill} isActive device={device} outputs={[output]} />
      <View pointerEvents="none" style={[styles.guide, rect(guide)]} />
      {stripView && <View pointerEvents="none" style={[styles.strip, rect(stripView)]} />}
      {toView && strip.map((l, i) => <View key={i} pointerEvents="none" style={[styles.line, rect(toView(l.box))]} />)}
      <View style={styles.panel}>
        <Text style={styles.big}>
          {code ? `${code.setId ?? '? ' + code.candidates.join('/')} ${padNumber(code.number, code.total)}/${code.total}` : 'Fit the card in the frame'}
        </Text>
        {card && <Text style={styles.name}>{card.nameEn ?? card.name}</Text>}
        {card?.nameEn && <Text style={styles.meta}>{card.name}</Text>}
        {card && <Text style={styles.meta}>{[card.rarity, card.illustrator && 'Illus. ' + card.illustrator].filter(Boolean).join(' · ')}</Text>}
        <Text style={styles.raw}>
          {strip.length ? strip.map((l, i) => `${i + 1}: ${l.text}`).join('\n') : 'nothing read in the corner'}
        </Text>
        <Text style={styles.raw}>{debug}</Text>
      </View>
    </View>
  );
}

const rect = (b: { left: number; top: number; right: number; bottom: number }) => ({
  position: 'absolute' as const, left: b.left, top: b.top, width: b.right - b.left, height: b.bottom - b.top,
});

const Centered = ({ text }: { text: string }) => (
  <View style={[styles.root, { alignItems: 'center', justifyContent: 'center' }]}>
    <Text style={styles.big}>{text}</Text>
  </View>
);

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#0C0B10' },
  guide: { borderColor: '#D9B26A', borderWidth: 2, borderRadius: 12 },
  strip: { borderColor: '#4ADE80', borderWidth: 2, backgroundColor: '#4ADE8022' },
  line: { borderColor: '#60A5FA', borderWidth: 1 },
  panel: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 20, paddingBottom: 48, backgroundColor: '#0C0B10E6' },
  big: { color: '#D9B26A', fontSize: 28, fontWeight: '700' },
  name: { color: '#fff', fontSize: 22, fontWeight: '600', marginTop: 4 },
  meta: { color: '#D9B26A', fontSize: 14, marginTop: 2 },
  raw: { color: '#aaa', marginTop: 8, fontFamily: 'Menlo', fontSize: 12 },
});
