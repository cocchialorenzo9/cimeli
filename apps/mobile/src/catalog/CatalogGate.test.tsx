import { act, render, screen, userEvent } from '@testing-library/react-native';
import { Text } from 'react-native';
import '../i18n';
import { memoryDb } from '../db/testDb';
import { migrate } from '../db/schema';
import { setMeta } from '../db/meta';
import type { Db } from '../db/types';
import { CatalogGate, RESYNC_AFTER_MS } from './CatalogGate';
import type { FetchJson } from './tcgdex';

const set = (id: string) => ({ id, name: `Set ${id}`, cardCount: { official: 10, total: 10 } });
const DATA: Record<string, unknown> = {
  '/en/series/tcgp': { id: 'tcgp', sets: [] },
  '/ja/sets': [set('SV2a')], '/ja/cards': [{ id: 'SV2a-001', localId: '001', name: 'A' }],
  '/it/sets': [], '/it/cards': [], '/en/sets': [], '/en/cards': [],
};
const okFetch = () => jest.fn<ReturnType<FetchJson>, Parameters<FetchJson>>(async (p) => {
  if (!(p in DATA)) throw new Error('404 ' + p);
  return DATA[p];
});

let db: Db;
beforeEach(async () => { db = memoryDb(); await migrate(db); });
const Child = () => <Text>app is ready</Text>;

it('first launch: shows the download state, then the app once the catalogue is in', async () => {
  const fetchJson = okFetch();
  await render(<CatalogGate db={db} fetchJson={fetchJson}><Child /></CatalogGate>);
  expect(await screen.findByText('app is ready')).toBeTruthy();
  expect((await db.all<{ n: number }>('SELECT count(*) n FROM CatalogCard'))[0].n).toBe(1);
});

it('a failed download shows a retry and never the app; retry recovers', async () => {
  const user = userEvent.setup();
  let online = false;
  const base = okFetch();
  const fetchJson: FetchJson = (p) => (online ? base(p) : Promise.reject(new Error('offline')));
  await render(<CatalogGate db={db} fetchJson={fetchJson}><Child /></CatalogGate>);
  expect(await screen.findByText(/Couldn't download the catalogue/)).toBeTruthy();
  expect(screen.queryByText('app is ready')).toBeNull();
  expect((await db.all<{ n: number }>('SELECT count(*) n FROM CatalogSet'))[0].n).toBe(0); // no half catalogue
  online = true;
  await user.press(screen.getByText('Try again'));
  expect(await screen.findByText('app is ready')).toBeTruthy();
});

it('an existing fresh catalogue opens the app without any download', async () => {
  await setMeta(db, 'catalogSyncedAt', '1000');
  const fetchJson = okFetch();
  await render(<CatalogGate db={db} fetchJson={fetchJson} now={() => 1000 + RESYNC_AFTER_MS}><Child /></CatalogGate>);
  expect(await screen.findByText('app is ready')).toBeTruthy();
  expect(fetchJson).not.toHaveBeenCalled();
});

it('a catalogue older than a week opens the app at once and refreshes in the background', async () => {
  await setMeta(db, 'catalogSyncedAt', '1000');
  const fetchJson = okFetch();
  await render(<CatalogGate db={db} fetchJson={fetchJson} now={() => 1001 + RESYNC_AFTER_MS}><Child /></CatalogGate>);
  expect(await screen.findByText('app is ready')).toBeTruthy();
  await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
  expect(fetchJson).toHaveBeenCalled();
});

it('a failed background refresh keeps the old catalogue and the app usable', async () => {
  await setMeta(db, 'catalogSyncedAt', '1000');
  await db.run("INSERT INTO CatalogSet (id, lang, name, cardCountOfficial, cardCountTotal) VALUES ('X','ja','Old',1,1)");
  await render(<CatalogGate db={db} fetchJson={() => Promise.reject(new Error('offline'))} now={() => 5 * RESYNC_AFTER_MS}><Child /></CatalogGate>);
  expect(await screen.findByText('app is ready')).toBeTruthy();
  await act(async () => { await new Promise((r) => setTimeout(r, 50)); });
  expect((await db.all<{ n: number }>('SELECT count(*) n FROM CatalogSet'))[0].n).toBe(1);
});
