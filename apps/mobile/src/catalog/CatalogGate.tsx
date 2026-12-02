import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { Db } from '../db/types';
import { getMeta } from '../db/meta';
import { colors } from '../ui/theme';
import { startBackfill } from './backfill';
import { enrichSets, syncCatalog } from './sync';
import { tcgdexFetch, type FetchJson } from './tcgdex';
import { font } from '../ui/typography';

export const RESYNC_AFTER_MS = 7 * 24 * 60 * 60 * 1000;

type State = 'checking' | 'syncing' | 'error' | 'ready';

/**
 * First-run gate: nothing below it renders until the catalogue exists (D4: never a half catalogue).
 * Once a catalogue exists the children show at once; a catalogue older than a week is refreshed silently.
 */
export function CatalogGate({ db, fetchJson = tcgdexFetch, now = Date.now, children }: { db: Db; fetchJson?: FetchJson; now?: () => number; children: ReactNode }) {
  const { t } = useTranslation();
  const [state, setState] = useState<State>('checking');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let live = true;
    const refresh = () => syncCatalog(db, fetchJson).then(() => { startBackfill(db, fetchJson); return enrichSets(db, fetchJson); }); // the re-sync erased every card's details
    (async () => {
      const syncedAt = await getMeta(db, 'catalogSyncedAt');
      if (syncedAt) {
        if (live) setState('ready');
        if (now() - Number(syncedAt) > RESYNC_AFTER_MS) refresh().catch(() => {});
        return;
      }
      if (live) setState('syncing');
      try {
        await syncCatalog(db, fetchJson);
        if (live) setState('ready');
        enrichSets(db, fetchJson).catch(() => {});
      } catch {
        if (live) setState('error');
      }
    })();
    return () => { live = false; };
  }, [db, attempt]);

  if (state === 'ready') return <>{children}</>;
  return (
    <View style={styles.root}>
      {state === 'error' ? (
        <>
          <Text style={styles.text}>{t('gate.error')}</Text>
          <Pressable accessibilityRole="button" style={styles.button} onPress={() => { setState('checking'); setAttempt((a) => a + 1); }}>
            <Text style={styles.buttonText}>{t('gate.retry')}</Text>
          </Pressable>
        </>
      ) : (
        <>
          <ActivityIndicator color={colors.gold} />
          {state === 'syncing' && (
            <>
              <Text style={styles.text}>{t('gate.downloading')}</Text>
              <Text style={styles.hint}>{t('gate.hint')}</Text>
            </>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 12 },
  text: { color: colors.text, fontFamily: font.regular, fontSize: 18, textAlign: 'center' },
  hint: { color: colors.muted, fontFamily: font.regular, fontSize: 14, textAlign: 'center' },
  button: { marginTop: 8, backgroundColor: colors.gold, borderRadius: 10, paddingVertical: 12, paddingHorizontal: 24 },
  buttonText: { color: colors.bg, fontFamily: font.bold, fontSize: 16 },
});
