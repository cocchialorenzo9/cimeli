import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { searchCards, type CardHit } from '../catalog/sets';
import type { Lang } from '../db/schema';
import type { Db } from '../db/types';
import { addPick, BinderNameError, removePick, reorderPicks, type Pocket } from '../dex/binders';
import { getCardLangs } from '../dex/prefs';
import { cardImageUri } from '../ui/images';
import { ReorderList } from '../ui/ReorderList';
import { Sheet, SheetButton } from '../ui/Sheet';
import { colors } from '../ui/theme';
import { font } from '../ui/typography';

/** Name field with a visible label; an empty or duplicate name shows a message under the field and keeps Save off. */
export function NameSheet({ title, initial = '', onSave, onClose }: { title: string; initial?: string; onSave: (name: string) => Promise<void>; onClose: () => void }) {
  const { t } = useTranslation();
  const [name, setName] = useState(initial);
  const [error, setError] = useState<'empty' | 'duplicate' | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (busy) return;
    if (!name.trim()) { setError('empty'); return; }
    setBusy(true);
    try { await onSave(name); } catch (e) {
      if (e instanceof BinderNameError) setError(e.reason); else throw e;
    } finally { setBusy(false); }
  };
  return (
    <Sheet title={title} closeLabel={t('binder.close')} onClose={onClose}>
      <Text style={styles.label}>{t('binder.nameLabel')}</Text>
      <TextInput
        value={name}
        onChangeText={(v) => { setName(v); setError(null); }}
        accessibilityLabel={t('binder.nameLabel')}
        style={styles.input}
        autoFocus
        autoCorrect={false}
        returnKeyType="done"
        onSubmitEditing={save}
        placeholderTextColor={colors.muted}
      />
      {error && <Text accessibilityLiveRegion="polite" style={styles.error}>{error === 'empty' ? t('binder.nameEmpty') : t('binder.nameDuplicate')}</Text>}
      <SheetButton label={t('binder.save')} primary disabled={!name.trim() || error !== null || busy} onPress={save} />
    </Sheet>
  );
}

/** Search and toggle cards of a picked binder. `picked` is the set of card ids already in it. */
export function CardPickerSheet({ db, binderId, picked, onChanged, onClose }: { db: Db; binderId: number; picked: string[]; onChanged: () => void; onClose: () => void }) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [hits, setHits] = useState<CardHit[]>([]);
  const [langs, setLangs] = useState<Lang[] | null>(null);
  const [mine, setMine] = useState(new Set(picked));
  useEffect(() => { getCardLangs(db).then(setLangs); }, [db]);
  useEffect(() => {
    if (!langs) return;
    let live = true;
    searchCards(db, query, 30, langs).then((h) => live && setHits(h));
    return () => { live = false; };
  }, [db, query, langs]);

  const toggle = async (h: CardHit) => {
    const next = new Set(mine);
    if (mine.has(h.id)) { await removePick(db, binderId, h.id); next.delete(h.id); } else { await addPick(db, binderId, h.id); next.add(h.id); }
    setMine(next);
    onChanged();
  };

  return (
    <Sheet title={t('binder.addCards')} closeLabel={t('binder.close')} onClose={onClose}>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder={t('binder.searchCards')}
        placeholderTextColor={colors.muted}
        accessibilityLabel={t('binder.searchCards')}
        style={styles.input}
        autoCorrect={false}
        autoCapitalize="none"
        clearButtonMode="while-editing"
      />
      {hits.length === 0 && <Text style={styles.muted}>{t('binder.pickerEmpty')}</Text>}
      {hits.map((h) => {
        const on = mine.has(h.id);
        const uri = cardImageUri(h.imageUrl, 'low');
        return (
          <Pressable
            key={`${h.id}:${h.lang}`}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={t(on ? 'binder.unpick' : 'binder.pick', { name: h.name })}
            onPress={() => toggle(h)}
            style={styles.row}
          >
            {uri ? <Image source={{ uri }} style={styles.thumb} contentFit="cover" accessibilityIgnoresInvertColors /> : <View style={styles.thumb} />}
            <View style={{ flex: 1 }}>
              <Text style={styles.name} numberOfLines={2}>{h.name}</Text>
              <Text style={styles.sub}>{`${h.setId} · ${h.localId} · ${h.lang.toUpperCase()}`}</Text>
            </View>
            <Text style={[styles.check, on && styles.checkOn]}>{on ? '✓' : '+'}</Text>
          </Pressable>
        );
      })}
      <SheetButton label={t('binder.done')} primary onPress={onClose} />
    </Sheet>
  );
}

/** Reorder the picks of a binder as a list (not a draggable grid). */
export function ArrangeSheet({ db, binderId, pockets, onChanged, onClose }: { db: Db; binderId: number; pockets: Pocket[]; onChanged: () => void; onClose: () => void }) {
  const { t } = useTranslation();
  const [order, setOrder] = useState(pockets.map((p) => p.cardId));
  const byId = new Map(pockets.map((p) => [p.cardId, p]));
  return (
    <Sheet title={t('binder.arrangeTitle')} closeLabel={t('binder.close')} onClose={onClose}>
      {order.length === 0 ? <Text style={styles.muted}>{t('binder.arrangeEmpty')}</Text> : (
        <ReorderList
          items={order}
          onReorder={async (next) => { setOrder(next); await reorderPicks(db, binderId, next); onChanged(); }}
          labels={{ grip: (id) => t('binder.grip', { name: byId.get(id)?.name ?? id }), moveUp: t('binder.moveUp'), moveDown: t('binder.moveDown') }}
          renderRow={(id) => (
            <View style={styles.arrangeRow}>
              <Text style={styles.sub}>{byId.get(id)?.localId}</Text>
              <Text style={styles.name} numberOfLines={1}>{byId.get(id)?.name}</Text>
            </View>
          )}
        />
      )}
      <SheetButton label={t('binder.done')} primary onPress={onClose} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  label: { color: colors.muted, fontFamily: font.regular, fontSize: 13 },
  input: { backgroundColor: colors.panel, color: colors.text, borderRadius: 10, paddingHorizontal: 12, minHeight: 44, fontFamily: font.regular, fontSize: 16 },
  error: { color: colors.danger, fontFamily: font.regular, fontSize: 14 },
  muted: { color: colors.muted, fontFamily: font.regular, fontSize: 15 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.panel, borderRadius: 12, padding: 8, minHeight: 44 },
  thumb: { width: 44, height: 62, borderRadius: 4, backgroundColor: colors.bg },
  name: { color: colors.text, fontSize: 16, fontFamily: font.semibold },
  sub: { color: colors.muted, fontFamily: font.regular, fontSize: 13, fontVariant: ['tabular-nums'] },
  check: { color: colors.muted, fontSize: 22, fontFamily: font.semibold, width: 32, textAlign: 'center' },
  checkOn: { color: colors.good },
  arrangeRow: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingRight: 12 },
});
