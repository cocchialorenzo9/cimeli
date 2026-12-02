import { useEffect, useMemo, useRef, useState } from 'react';
import { LayoutChangeEvent, Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Camera, useCameraDevice, useCameraPermission } from 'react-native-vision-camera';
import type { Lang } from '../db/schema';
import type { Db } from '../db/types';
import { bindersJoining, type Binder } from '../dex/binders';
import { detectPrintedLang } from '../recognition/lang';
import { useOcrOutput, type OcrFrame } from '../recognition/OcrRecognizer';
import { readFrame, type SetInfo } from '../recognition/resolve';
import type { Identification, Match } from '../recognition/resolver';
import { guideRect, linesInside, roiOf, viewToImage, type OcrLine, type Size } from '../recognition/roi';
import { createStabilizer } from '../recognition/stabilizer';
import { colors } from '../ui/theme';
import { ConfirmSheet } from './ConfirmSheet';
import { JoinedToast } from './JoinedToast';
import { identifyStable, loadSetInfos } from './pipeline';
import { font } from '../ui/typography';

/**
 * Camera + OCR -> vote on the printed code -> identify in the local catalogue -> "Is this:" sheet.
 * While the sheet is open OCR is paused, so the result cannot change under the user's thumb.
 */
export function ScanScreen({ db, focused, onOpenCard, onOpenBinder }: { db: Db; focused: boolean; onOpenCard: (card: Match) => void; onOpenBinder?: (binder: Binder, cardId: string, filled: boolean) => void }) {
  const { t } = useTranslation();
  const { hasPermission, canRequestPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice('back');
  const [view, setView] = useState<Size>({ w: 1, h: 1 });
  const [result, setResult] = useState<Identification | null>(null);
  const [manual, setManual] = useState(false);
  const [debugOn, setDebugOn] = useState(false);
  const [strip, setStrip] = useState<OcrLine[]>([]);
  const [imageSize, setImageSize] = useState<Size | null>(null);
  const [debugText, setDebugText] = useState('');
  const [added, setAdded] = useState<{ name: string; cardId: string; wasOwned: boolean; binders: Binder[] } | null>(null);
  // a toast that names binders stays a little longer: it can be tapped
  useEffect(() => { if (!added) return; const id = setTimeout(() => setAdded(null), added.binders.length > 0 ? 4000 : 2200); return () => clearTimeout(id); }, [added]);

  const stab = useRef(createStabilizer());
  const paused = useRef(false);
  const printedLang = useRef<Lang | null>(null);
  const sets = useRef<SetInfo[]>([]);
  const viewRef = useRef(view);
  viewRef.current = view;
  // the camera callback may be captured once by the hook, so it reads this through a ref
  const debugRef = useRef(false);
  debugRef.current = debugOn;

  useEffect(() => { loadSetInfos(db).then((s) => { sets.current = s; }); }, [db]);
  useEffect(() => { if (!hasPermission) requestPermission(); }, [hasPermission]);

  const reset = () => {
    stab.current = createStabilizer();
    printedLang.current = null;
    paused.current = false;
    setManual(false);
    setResult(null);
  };

  const openSearch = () => {
    paused.current = true;
    setManual(true);
    setResult({ kind: 'none' });
  };

  /** One frame of recognised text (from the camera, or typed in the dev box). */
  const onText = (text: string) => {
    if (paused.current) return;
    printedLang.current = detectPrintedLang(text) ?? printedLang.current;
    const stable = stab.current.push(readFrame(text, sets.current), Date.now());
    if (!stable) return;
    paused.current = true;
    identifyStable(db, stable, printedLang.current).then((r) => (paused.current ? setResult(r) : undefined)).catch(() => { paused.current = false; });
  };

  const { output } = useOcrOutput((f: OcrFrame) => {
    onText(f.text);
    if (!debugRef.current) return;
    const img = f.image;
    setDebugText(`lines ${f.lines.length} | image ${img ? img.w + 'x' + img.h : '?'}`);
    if (!img) return;
    setImageSize(img);
    setStrip(linesInside(f.lines, roiOf(viewToImage(viewRef.current, img).toImage(guideRect(viewRef.current))), 6));
  }, (e) => setDebugText('OCR error: ' + e.message));

  const guide = useMemo(() => guideRect(view), [view]);
  const toView = useMemo(() => (imageSize ? viewToImage(view, imageSize).toView : null), [view, imageSize]);
  const onLayout = (e: LayoutChangeEvent) => setView({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height });
  const canScan = hasPermission && device != null;

  return (
    <View style={styles.root} onLayout={onLayout}>
      {canScan && <Camera style={StyleSheet.absoluteFill} isActive={focused} device={device} outputs={[output]} />}
      {canScan && <View pointerEvents="none" style={[styles.guide, rect(guide)]} />}
      {canScan && debugOn && toView && strip.map((l, i) => <View key={i} pointerEvents="none" style={[styles.line, rect(toView(l.box))]} />)}
      {!canScan && (
        <View style={styles.center}>
          <Text style={styles.msg}>{!hasPermission ? t('scan.cameraPermission') : t('scan.noCamera')}</Text>
          {!hasPermission && <Text style={styles.why}>{t('scan.cameraWhy')}</Text>}
          {!hasPermission && (
            <Pressable accessibilityRole="button" style={styles.allow} onPress={() => (canRequestPermission ? requestPermission() : Linking.openSettings())}>
              <Text style={styles.allowText}>{canRequestPermission ? t('scan.allowCamera') : t('scan.openSettings')}</Text>
            </Pressable>
          )}
        </View>
      )}
      {!result && (
        <View style={styles.hintBar}>
          {added && <Text accessibilityLiveRegion="polite" style={styles.added} numberOfLines={1}>{t('scan.added', { name: added.name })}</Text>}
          {added && <JoinedToast binders={added.binders} wasOwned={added.wasOwned} onOpen={(b) => { setAdded(null); onOpenBinder?.(b, added.cardId, !added.wasOwned); }} />}
          <Pressable onLongPress={() => setDebugOn((d) => !d)} delayLongPress={800}><Text style={styles.hint}>{t('scan.hint')}</Text></Pressable>
          {debugOn && <Text style={styles.raw}>{strip.map((l) => l.text).join('\n') || '–'}{'\n'}{debugText}</Text>}
          <Pressable accessibilityRole="button" hitSlop={8} onPress={openSearch}><Text style={styles.searchLink}>{t('scan.search')}</Text></Pressable>
          {__DEV__ && <DevReading onText={(text) => { for (let i = 0; i < 3; i++) onText(text); }} />}
        </View>
      )}
      {result && (
        <ConfirmSheet
          db={db}
          identification={result}
          manual={manual}
          onClose={reset}
          onAdded={(scanNext, card, info) => {
            reset();
            if (!scanNext) { onOpenCard(card); return; }
            // never waits for anything slow: binders come from the local catalogue, and the toast shows at once either way
            setAdded({ name: card.name, cardId: card.cardId, wasOwned: info.wasOwned, binders: [] });
            bindersJoining(db, card.cardId).then((binders) => setAdded((cur) => (cur && cur.cardId === card.cardId ? { ...cur, binders } : cur))).catch(() => {});
          }}
        />
      )}
    </View>
  );
}

/** Development only: types a code line as if the camera had read it (the iOS Simulator has no camera). */
function DevReading({ onText }: { onText: (text: string) => void }) {
  const [text, setText] = useState('SV8 031/106');
  return (
    <View style={styles.dev}>
      <TextInput value={text} onChangeText={setText} style={styles.devInput} autoCapitalize="characters" autoCorrect={false} accessibilityLabel="dev code line" />
      <Pressable accessibilityRole="button" accessibilityLabel="dev read" style={styles.devBtn} onPress={() => onText(text)}><Text style={styles.devBtnText}>Read</Text></Pressable>
    </View>
  );
}

const rect = (b: { left: number; top: number; right: number; bottom: number }) => ({ position: 'absolute' as const, left: b.left, top: b.top, width: b.right - b.left, height: b.bottom - b.top });

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  msg: { color: colors.text, fontSize: 20, fontFamily: font.display, textAlign: 'center' },
  why: { color: colors.muted, fontFamily: font.regular, fontSize: 15, textAlign: 'center', marginTop: 8, maxWidth: 300 },
  allow: { marginTop: 20, backgroundColor: colors.gold, borderRadius: 12, paddingVertical: 12, paddingHorizontal: 24 },
  allowText: { color: colors.bg, fontSize: 16, fontFamily: font.bold },
  searchLink: { color: colors.text, fontFamily: font.regular, fontSize: 15, textAlign: 'center', textDecorationLine: 'underline', paddingVertical: 6 },
  guide: { borderColor: colors.gold, borderWidth: 2, borderRadius: 12 },
  line: { borderColor: '#60A5FA', borderWidth: 1 },
  hintBar: { position: 'absolute', bottom: 0, left: 0, right: 0, padding: 16, paddingBottom: 28, backgroundColor: '#0C0B10CC', gap: 8 },
  added: { alignSelf: 'center', color: colors.bg, backgroundColor: colors.good, fontSize: 15, fontFamily: font.bold, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 16, overflow: 'hidden', maxWidth: '100%' },
  hint: { color: colors.gold, fontSize: 19, fontFamily: font.display, textAlign: 'center' },
  raw: { color: colors.muted, fontFamily: 'Menlo', fontSize: 12 },
  dev: { flexDirection: 'row', gap: 8 },
  devInput: { flex: 1, backgroundColor: colors.panel, color: colors.text, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 8 },
  devBtn: { backgroundColor: colors.gold, borderRadius: 8, paddingHorizontal: 16, justifyContent: 'center' },
  devBtnText: { color: colors.bg, fontFamily: font.bold },
});
