import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { colors } from './theme';
import { font } from './typography';

/** The bottom sheet pattern of the scan confirmation (DESIGN.md "Bottom sheet"): backdrop, 20pt top radius, max height 82%. */
export function Sheet({ title, closeLabel, onClose, children }: { title: string; closeLabel: string; onClose: () => void; children: ReactNode }) {
  return (
    // a Modal covers the whole screen, so the keyboard offset is measured against the screen and the sheet rises above the keyboard
    // instead of being covered (inside the tab content, KeyboardAvoidingView measured the wrong frame)
    <Modal transparent visible animationType="fade" onRequestClose={onClose} statusBarTranslucent>
    <KeyboardAvoidingView style={styles.wrap} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel={closeLabel} />
      <View style={styles.sheet} accessibilityViewIsModal>
        <View style={styles.head}>
          <Text style={styles.title} accessibilityRole="header">{title}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} hitSlop={12} onPress={onClose} style={styles.x}><Text style={styles.xText}>✕</Text></Pressable>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body}>{children}</ScrollView>
      </View>
    </KeyboardAvoidingView>
    </Modal>
  );
}

/** A 44pt button: gold when primary (one per screen), panel otherwise. */
export function SheetButton({ label, onPress, primary, disabled }: { label: string; onPress: () => void; primary?: boolean; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.btn, primary && styles.btnPrimary, disabled && styles.btnDisabled, pressed && { opacity: 0.85 }]}
    >
      <Text style={[styles.btnText, primary && !disabled && styles.btnTextPrimary]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,backgroundColor: '#0C0B10B3' },
  sheet: { backgroundColor: colors.bg, borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '82%', borderTopWidth: 1, borderColor: colors.panel },
  head: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, paddingBottom: 4 },
  title: { color: colors.text, fontSize: 22, fontFamily: font.display, flex: 1 },
  x: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: -10 },
  xText: { color: colors.muted, fontFamily: font.regular, fontSize: 20 },
  body: { padding: 16, gap: 10, paddingBottom: 36 },
  btn: { minHeight: 44, borderRadius: 10, paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.panel },
  btnPrimary: { backgroundColor: colors.gold },
  btnDisabled: { backgroundColor: colors.track },
  btnText: { color: colors.text, fontSize: 16, fontFamily: font.semibold },
  btnTextPrimary: { color: colors.bg },
});
