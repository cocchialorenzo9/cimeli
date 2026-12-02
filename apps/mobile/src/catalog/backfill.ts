import { useSyncExternalStore } from 'react';
import type { Db } from '../db/types';
import { backfillOwnedDetails } from './detail';
import { tcgdexFetch, type FetchJson } from './tcgdex';

export type BackfillState = { running: boolean; done: number; total: number };

let state: BackfillState = { running: false, done: 0, total: 0 };
const listeners = new Set<() => void>();
const set = (next: BackfillState) => { state = next; listeners.forEach((l) => l()); };

export const getBackfillState = () => state;
export const subscribeBackfill = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/** For the Cards tab: progress of the owned-card details fetch (drives the "Fetching card details" banner). */
export const useBackfill = (): BackfillState => useSyncExternalStore(subscribeBackfill, getBackfillState);

let current: Promise<void> | null = null;

/** Starts the owned-card details backfill unless one is already running; call it at launch and after a catalogue re-sync. */
export function startBackfill(db: Db, fetchJson: FetchJson = tcgdexFetch): Promise<void> {
  if (current) return current;
  set({ running: true, done: 0, total: 0 });
  current = backfillOwnedDetails(db, fetchJson, { onProgress: (done, total) => set({ running: true, done, total }) })
    .then(() => {})
    .catch(() => {})
    .finally(() => { current = null; set({ running: false, done: state.done, total: state.total }); });
  return current;
}
