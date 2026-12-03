import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Dimensions, FlatList, Pressable, ScrollView, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { useTranslation } from 'react-i18next';
import { getMeta, setMeta } from '../db/meta';
import type { Lang } from '../db/schema';
import type { Db } from '../db/types';
import { binderPage, deleteBinder, getBinder, pageCount, pageOf, PAGE_SIZE, renameBinder, type BinderPage, type Pocket } from '../dex/binders';
import { PocketPage } from '../ui/PocketPage';
import { ProgressHandle } from '../ui/ProgressHandle';
import { Sheet, SheetButton } from '../ui/Sheet';
import { colors } from '../ui/theme';
import { font } from '../ui/typography';
import { ArrangeSheet, CardPickerSheet, NameSheet } from './BinderSheets';

export const BINDER_HINT_KEY = 'binderHintSeen';
const MAX_PAGE_WIDTH = 420;

type Dialog = 'rename' | 'delete' | 'add' | 'arrange' | null;

/**
 * One binder, one 3x3 page at a time: progress "34 of 207" over a bar with a draggable page handle, the page (swipe to flip),
 * a caption row and prev / next buttons. The same screen serves set binders and picked binders.
 * The header's overflow button is owned by the route; it passes `menuOpen` and `onCloseMenu`.
 */
export function BinderPageScreen({ db, binderId, initialCardId, fillCardId, menuOpen, onCloseMenu, onDeleted, onRenamed, onOpenCard, onOpenSettings, refreshKey = 0 }: {
  db: Db;
  binderId: number;
  /** open at the page holding this card (from the scan toast) */
  initialCardId?: string;
  /** the card that was just added: its pocket fills with a short fade */
  fillCardId?: string;
  menuOpen: boolean;
  onCloseMenu: () => void;
  onDeleted: () => void;
  onRenamed?: (name: string) => void;
  onOpenCard: (cardId: string, lang: Lang) => void;
  onOpenSettings: () => void;
  refreshKey?: number;
}) {
  const { t, i18n } = useTranslation();
  const uiLang: Lang = i18n.language === 'it' ? 'it' : 'en';
  const [data, setData] = useState<BinderPage | null>(null);
  const [page, setPage] = useState(0);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [reduceMotion, setReduceMotion] = useState(false);
  const [hint, setHint] = useState(false);
  const [width, setWidth] = useState(Math.min(MAX_PAGE_WIDTH, Dimensions.get('window').width) - 24);
  const list = useRef<FlatList<number>>(null);
  const started = useRef(false);
  // the fill fade plays once: cleared shortly after opening so a page that remounts while flipping does not replay it
  const [fillId, setFillId] = useState(fillCardId);
  useEffect(() => { if (!fillId) return; const id = setTimeout(() => setFillId(undefined), 1000); return () => clearTimeout(id); }, [fillId]);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => { AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion).catch(() => {}); }, []);

  useEffect(() => {
    let live = true;
    (async () => {
      // a binder deleted from another screen of the stack (card page -> binder -> delete -> back) is gone: leave instead of showing stale pockets
      if (!(await getBinder(db, binderId))) { if (live) onDeleted(); return; }
      const d = await binderPage(db, binderId, uiLang);
      if (!live) return;
      setData(d);
      // read now: a state updater runs later, after `started` has been set
      const first = !started.current;
      started.current = true;
      const at = first && initialCardId ? d.pockets.findIndex((x) => x.cardId === initialCardId) : -1;
      setPage((p) => (at >= 0 ? pageOf(at) : Math.min(p, pageCount(d.total) - 1)));
      if (d.total > 0 && !(await getMeta(db, BINDER_HINT_KEY))) setHint(true);
    })();
    return () => { live = false; };
  }, [db, binderId, uiLang, refreshKey, version, initialCardId]);

  const pages = data ? pageCount(data.total) : 1;
  const goTo = useCallback((p: number) => {
    const next = Math.max(0, Math.min(pages - 1, p));
    setPage(next);
    list.current?.scrollToIndex({ index: next, animated: !reduceMotion });
  }, [pages, reduceMotion]);

  if (!data) return <View style={styles.root} />;

  const { binder, pockets, owned, total } = data;
  const pageNumbers = Array.from({ length: pages }, (_, i) => i);
  const slice = (p: number) => pockets.slice(p * PAGE_SIZE, p * PAGE_SIZE + PAGE_SIZE);
  const rangeOf = (p: number) => { const s = slice(p); return s.length ? { from: s[0].localId, to: s[s.length - 1].localId } : null; };
  const complete = total > 0 && owned === total;
  const langName = binder.lang ? t(`settings.langName.${binder.lang}`) : '';

  const dismissHint = () => { setHint(false); setMeta(db, BINDER_HINT_KEY, '1').catch(() => {}); };
  const close = () => setDialog(null);

  let caption = t('binder.captionEmpty');
  const r = rangeOf(page);
  // a picked binder mixes sets, so its pockets have no meaningful number range
  if (total > 0 && r && binder.kind === 'picks') caption = t('binder.captionPicks', { page: page + 1, pages, owned: slice(page).filter((p) => p.owned).length, count: slice(page).length });
  else if (total > 0 && r) caption = t('binder.caption', { page: page + 1, pages, from: r.from, to: r.to, owned: slice(page).filter((p) => p.owned).length, count: slice(page).length });

  const openCard = (p: Pocket) => onOpenCard(p.cardId, p.lang);

  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.content} onLayout={(e: LayoutChangeEvent) => setWidth(Math.min(MAX_PAGE_WIDTH, e.nativeEvent.layout.width) - 24)}>
        {/* the page sits at the top and the caption and page bar are pushed to the bottom of the screen; when the content is taller than the screen it simply scrolls */}
        <View style={{ width: width, flexGrow: 1, justifyContent: 'space-between' }}>
          <View>
          {binder.kind === 'set' && (
            <View style={styles.metaRow}>
              <Text style={styles.meta}>{t('binder.meta', { lang: langName, id: binder.setId })}</Text>
              {data.enOnly && <Text style={styles.tag}>{t('binder.enOnly')}</Text>}
            </View>
          )}
          {data.status === 'setMissing' ? (
            <View style={styles.message}>
              <Text style={styles.messageText}>{t('binder.setGone')}</Text>
              <SheetButton label={t('binder.openSettings')} primary onPress={onOpenSettings} />
            </View>
          ) : (
            <>
              <Text style={[styles.progress, complete && styles.complete]} accessibilityLiveRegion="polite">
                {complete ? t('binder.complete', { total }) : t('binder.progress', { owned, total })}
              </Text>
              {/* the one-time hint explains the page, so it sits above it */}
              {hint && (
                <Pressable accessibilityRole="button" accessibilityLabel={`${t('binder.hint')} ${t('binder.hintOk')}`} onPress={dismissHint} style={styles.hint}>
                  <Text style={styles.hintText}>{t('binder.hint')}</Text>
                  <Text style={styles.hintOk}>{t('binder.hintOk')}</Text>
                </Pressable>
              )}
              {total === 0 ? (
                <View style={styles.message}>
                  <Text style={styles.messageText}>{t('binder.emptyPicks')}</Text>
                  <SheetButton label={t('binder.addCards')} primary onPress={() => setDialog('add')} />
                </View>
              ) : (
                <FlatList
                  key={width} // a new width means new page offsets: remount at the current page
                  ref={list}
                  data={pageNumbers}
                  horizontal
                  pagingEnabled
                  showsHorizontalScrollIndicator={false}
                  keyExtractor={(p) => String(p)}
                  extraData={`${width}:${pockets.length}:${owned}`}
                  getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
                  initialScrollIndex={page}
                  initialNumToRender={1}
                  windowSize={3}
                  onMomentumScrollEnd={(e) => setPage(Math.max(0, Math.min(pages - 1, Math.round(e.nativeEvent.contentOffset.x / width))))}
                  renderItem={({ item }) => (
                    <PocketPage pockets={slice(item)} width={width} onOpen={openCard} fillId={fillId} animate={!reduceMotion} onEmptyPress={binder.kind === 'picks' ? () => setDialog('add') : undefined} />
                  )}
                />
              )}
            </>
          )}
          </View>
          {data.status !== 'setMissing' && (
            <View>
              <Text style={styles.caption} accessibilityLiveRegion="polite">{caption}</Text>
              {/* the page bar sits below the page, between the arrows: in thumb reach, and away from iOS's swipe-back edge */}
              <View style={styles.pager}>
                {pages > 1 && (
                  <Pressable accessibilityRole="button" accessibilityLabel={t('binder.prev')} accessibilityState={{ disabled: page === 0 }} disabled={page === 0} onPress={() => goTo(page - 1)} style={[styles.arrow, page === 0 && styles.arrowOff]}>
                    <Text style={styles.arrowText}>‹</Text>
                  </Pressable>
                )}
                <View style={styles.barSlot}>
                  <ProgressHandle
                    pages={pages}
                    page={page}
                    ratio={total ? owned / total : 0}
                    onJump={goTo}
                    bubble={(p) => (binder.kind === 'picks' ? t('binder.captionPage', { page: p + 1, pages }) : t('binder.bubble', { page: p + 1, number: rangeOf(p)?.from ?? '' }))}
                    labels={{ name: t('binder.handle'), value: t('binder.handleValue', { page: page + 1, pages }) }}
                  />
                </View>
                {pages > 1 && (
                  <Pressable accessibilityRole="button" accessibilityLabel={t('binder.next')} accessibilityState={{ disabled: page === pages - 1 }} disabled={page === pages - 1} onPress={() => goTo(page + 1)} style={[styles.arrow, page === pages - 1 && styles.arrowOff]}>
                    <Text style={styles.arrowText}>›</Text>
                  </Pressable>
                )}
              </View>
            </View>
          )}
        </View>
      </ScrollView>

      {menuOpen && dialog === null && (
        <Sheet title={t('binder.overflow')} closeLabel={t('binder.close')} onClose={onCloseMenu}>
          <SheetButton label={t('binder.rename')} onPress={() => { onCloseMenu(); setDialog('rename'); }} />
          {binder.kind === 'picks' && <SheetButton label={t('binder.addCards')} onPress={() => { onCloseMenu(); setDialog('add'); }} />}
          {binder.kind === 'picks' && <SheetButton label={t('binder.arrange')} onPress={() => { onCloseMenu(); setDialog('arrange'); }} />}
          <SheetButton label={t('binder.delete')} onPress={() => { onCloseMenu(); setDialog('delete'); }} />
        </Sheet>
      )}
      {dialog === 'rename' && (
        <NameSheet title={t('binder.rename')} initial={binder.name} onClose={close} onSave={async (name) => { await renameBinder(db, binderId, name); onRenamed?.(name.trim()); close(); reload(); }} />
      )}
      {dialog === 'delete' && (
        <Sheet title={t('binder.deleteTitle', { name: binder.name })} closeLabel={t('binder.close')} onClose={close}>
          <Text style={styles.messageText}>{t('binder.deleteBody')}</Text>
          <SheetButton label={t('binder.delete')} onPress={async () => { await deleteBinder(db, binderId); close(); onDeleted(); }} />
          <SheetButton label={t('binder.cancel')} onPress={close} />
        </Sheet>
      )}
      {dialog === 'add' && <CardPickerSheet db={db} binderId={binderId} picked={pockets.map((p) => p.cardId)} onChanged={reload} onClose={close} />}
      {dialog === 'arrange' && <ArrangeSheet db={db} binderId={binderId} pockets={pockets} onChanged={reload} onClose={close} />}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 12, paddingBottom: 40, alignItems: 'center', flexGrow: 1 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 },
  meta: { color: colors.muted, fontFamily: font.regular, fontSize: 14 },
  tag: { color: colors.muted, borderColor: colors.track, borderWidth: 1, fontSize: 11, fontFamily: font.bold, paddingHorizontal: 6, paddingVertical: 1, borderRadius: 4, overflow: 'hidden' },
  progress: { color: colors.text, fontFamily: font.semibold, fontSize: 16, fontVariant: ['tabular-nums'] },
  complete: { color: colors.good },
  caption: { color: colors.muted, fontFamily: font.regular, fontSize: 13, textAlign: 'center', marginTop: 10, fontVariant: ['tabular-nums'] },
  pager: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  barSlot: { flex: 1 },
  arrow: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.panel, alignItems: 'center', justifyContent: 'center' },
  arrowOff: { opacity: 0.35 },
  arrowText: { color: colors.text, fontSize: 26, fontFamily: font.semibold, marginTop: -3 },
  message: { backgroundColor: colors.panel, borderRadius: 12, padding: 16, gap: 12, marginTop: 8 },
  messageText: { color: colors.text, fontFamily: font.regular, fontSize: 16, lineHeight: 22 },
  hint: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 44, marginTop: 8, marginBottom: 8, backgroundColor: colors.panel, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
  hintText: { color: colors.muted, fontFamily: font.regular, fontSize: 14, flex: 1 },
  hintOk: { color: colors.text, fontFamily: font.semibold, fontSize: 14 },
});
