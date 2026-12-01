import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { enrichSets, syncCatalog } from '../catalog/sync';
import { tcgdexFetch, type FetchJson } from '../catalog/tcgdex';
import { getMeta } from '../db/meta';
import type { Db } from '../db/types';
import { getLanguagePreference, setLanguagePreference, type LanguagePreference } from '../i18n';
import { Segmented } from '../ui/Segmented';
import { colors } from '../ui/theme';

type Sync = 'idle' | 'syncing' | 'ok' | 'failed';

export function SettingsScreen({ db, deviceLanguage, version, fetchJson = tcgdexFetch }: { db: Db; deviceLanguage: string | null; version: string; fetchJson?: FetchJson }) {
  const { t, i18n } = useTranslation();
  const [pref, setPref] = useState<LanguagePreference>('system');
  const [syncedAt, setSyncedAt] = useState<number | null>(null);
  const [sync, setSync] = useState<Sync>('idle');

  useEffect(() => {
    getLanguagePreference(db).then(setPref);
    getMeta(db, 'catalogSyncedAt').then((v) => setSyncedAt(v ? Number(v) : null));
  }, [db]);

  const pickLanguage = (p: LanguagePreference) => {
    setPref(p);
    setLanguagePreference(db, p, deviceLanguage).catch(() => {});
  };

  const resync = async () => {
    if (sync === 'syncing') return;
    setSync('syncing');
    try {
      await syncCatalog(db, fetchJson);
      setSyncedAt(Number(await getMeta(db, 'catalogSyncedAt')));
      setSync('ok');
      enrichSets(db, fetchJson).catch(() => {});
    } catch {
      setSync('failed'); // all-or-nothing: the previous catalogue is untouched
    }
  };

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.content}>
      <Text style={styles.section}>{t('settings.language')}</Text>
      <Segmented
        options={[{ value: 'system', label: t('settings.system') }, { value: 'en', label: 'English' }, { value: 'it', label: 'Italiano' }]}
        value={pref}
        onChange={pickLanguage}
      />
      <Text style={styles.section}>{t('settings.catalogue')}</Text>
      <Text style={styles.muted}>{syncedAt ? t('settings.lastSynced', { date: new Date(syncedAt).toLocaleDateString(i18n.language) }) : t('settings.neverSynced')}</Text>
      <Pressable accessibilityRole="button" disabled={sync === 'syncing'} onPress={resync} style={[styles.btn, sync === 'syncing' && { opacity: 0.5 }]}>
        <Text style={styles.btnText}>{sync === 'syncing' ? t('settings.syncing') : t('settings.resync')}</Text>
      </Pressable>
      {sync === 'ok' && <Text style={styles.ok}>{t('settings.synced')}</Text>}
      {sync === 'failed' && <Text style={styles.error}>{t('settings.syncFailed')}</Text>}
      <View style={styles.spacer} />
      <Text style={styles.muted}>{t('settings.version', { version })}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, gap: 10 },
  section: { color: colors.gold, fontSize: 18, fontWeight: '700', marginTop: 12 },
  muted: { color: colors.muted, fontSize: 14 },
  btn: { backgroundColor: colors.gold, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  btnText: { color: colors.bg, fontSize: 16, fontWeight: '700' },
  ok: { color: '#4ADE80', fontSize: 14 },
  error: { color: '#F87171', fontSize: 14 },
  spacer: { height: 24 },
});
