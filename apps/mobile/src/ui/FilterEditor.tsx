import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View, Pressable } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Chip } from './Chip';
import { Sheet, SheetButton } from './Sheet';
import { colors } from './theme';
import { font } from './typography';

export type FilterKind = 'pokemon' | 'artist' | 'set' | 'language' | 'variant';
export const FILTER_KINDS: FilterKind[] = ['pokemon', 'artist', 'set', 'language', 'variant'];

/** One pickable value: `key` is what goes in the rule (a dex number, a folded artist name, a set id...). */
export type PickItem = { key: string; label: string; count: number };

/**
 * The chip bar of the Cards tab: one chip per kind, most used first. Tapping opens that kind's picker; a chip holding values shows
 * them ("Pokémon: Gengar +1") with an x that clears it.
 */
export function FilterBar({ selected, labelOf, onOpen, onClear }: {
  /** the chosen keys per kind */
  selected: Record<FilterKind, string[]>;
  /** display text of a chosen key */
  labelOf: (kind: FilterKind, key: string) => string;
  onOpen: (kind: FilterKind) => void;
  onClear: (kind: FilterKind) => void;
}) {
  const { t } = useTranslation();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bar} contentContainerStyle={styles.chips}>
      {FILTER_KINDS.map((kind) => {
        const keys = selected[kind];
        const kindName = t(`filters.${kind}`);
        const first = keys[0] !== undefined ? labelOf(kind, keys[0]) : '';
        const label = keys.length === 0 ? kindName : keys.length === 1 ? t('filters.chip', { kind: kindName, value: first }) : t('filters.chipMore', { kind: kindName, value: first, count: keys.length - 1 });
        return (
          <Chip
            key={kind}
            label={label}
            on={keys.length > 0}
            onPress={() => onOpen(kind)}
            onClear={() => onClear(kind)}
            clearLabel={t('filters.clear', { kind: kindName })}
            accessibilityLabel={keys.length ? t('filters.chipLabel', { kind: kindName, value: keys.map((k) => labelOf(kind, k)).join(', ') }) : t('filters.chipEmpty', { kind: kindName })}
          />
        );
      })}
    </ScrollView>
  );
}

/** Multi-select sheet: search on top, rows with name and owned count (most owned first, A to Z while searching), a gold "Done (n)". */
export function PickerSheet({ kind, items, selected, loading, onChange, onClose }: {
  kind: FilterKind;
  items: PickItem[];
  selected: string[];
  /** card details are still being fetched, so the list can grow */
  loading: boolean;
  onChange: (keys: string[]) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const shown = useMemo(() => {
    if (!q) return items;
    return items.filter((i) => i.label.toLowerCase().includes(q)).sort((a, b) => a.label.localeCompare(b.label));
  }, [items, q]);
  const toggle = (key: string) => onChange(selected.includes(key) ? selected.filter((k) => k !== key) : [...selected, key]);
  return (
    <Sheet title={t(`filters.${kind}`)} closeLabel={t('binder.close')} onClose={onClose}>
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder={t('filters.search')}
        accessibilityLabel={t('filters.search')}
        placeholderTextColor={colors.muted}
        style={styles.search}
        autoCorrect={false}
        autoCapitalize="none"
        clearButtonMode="while-editing"
      />
      {items.length === 0 && <Text style={styles.muted}>{loading ? t('filters.nothingLoading') : t('filters.nothing')}</Text>}
      {shown.map((i) => {
        const on = selected.includes(i.key);
        return (
          <Pressable
            key={i.key}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={t('filters.row', { name: i.label, count: t('filters.rowCount', { count: i.count }), state: t(on ? 'filters.rowOn' : 'filters.rowOff') })}
            onPress={() => toggle(i.key)}
            style={styles.row}
          >
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{i.label}</Text>
              <Text style={styles.sub}>{t('filters.rowCount', { count: i.count })}</Text>
            </View>
            <Text style={[styles.check, on && styles.checkOn]}>{on ? '✓' : ''}</Text>
          </Pressable>
        );
      })}
      <SheetButton label={selected.length ? t('filters.done', { count: selected.length }) : t('filters.doneNone')} primary onPress={onClose} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  bar: { flexGrow: 0, flexShrink: 0 },
  chips: { paddingHorizontal: 12, paddingVertical: 2, gap: 8, alignItems: 'center' },
  search: { backgroundColor: colors.panel, color: colors.text, borderRadius: 10, paddingHorizontal: 12, minHeight: 44, fontFamily: font.regular, fontSize: 16 },
  muted: { color: colors.muted, fontFamily: font.regular, fontSize: 15 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 44, backgroundColor: colors.panel, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 6 },
  name: { color: colors.text, fontSize: 16, fontFamily: font.semibold },
  sub: { color: colors.muted, fontFamily: font.regular, fontSize: 13, fontVariant: ['tabular-nums'] },
  check: { color: colors.good, fontSize: 20, fontFamily: font.semibold, width: 28, textAlign: 'center' },
  checkOn: { color: colors.good },
});
