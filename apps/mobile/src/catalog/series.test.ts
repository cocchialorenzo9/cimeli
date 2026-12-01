import { memoryDb } from '../db/testDb';
import { migrate } from '../db/schema';
import { syncCatalog } from './sync';
import type { FetchJson } from './tcgdex';

const set = (id: string) => ({ id, name: `Set ${id}`, cardCount: { official: 10, total: 10 } });
const BASE: Record<string, unknown> = {
  '/en/series/tcgp': { id: 'tcgp', sets: [] },
  '/ja/sets': [set('PMCG1'), set('SV8'), set('SV-P')], '/ja/cards': [],
  '/it/sets': [], '/it/cards': [], '/en/sets': [], '/en/cards': [],
};
const SERIES: Record<string, unknown> = {
  '/ja/series': [{ id: 'PMCG', name: 'PMCG ja' }, { id: 'SV', name: 'SV ja' }],
  '/ja/series/PMCG': { id: 'PMCG', name: 'PMCG ja', sets: [{ id: 'PMCG1' }] },
  '/ja/series/SV': { id: 'SV', name: 'SV ja', sets: [{ id: 'SV8' }, { id: 'SV-P' }] },
};
const fetcher = (data: Record<string, unknown>): FetchJson => async (p) => {
  if (!(p in data)) throw new Error('404 ' + p);
  return data[p];
};
const setSeries = async (db: ReturnType<typeof memoryDb>) =>
  Object.fromEntries((await db.all<{ id: string; serie: string | null }>("SELECT id, serie FROM CatalogSet WHERE lang = 'ja'")).map((r) => [r.id, r.serie]));

it('stores series with their order and tags each set with its series', async () => {
  const db = memoryDb();
  await migrate(db);
  await syncCatalog(db, fetcher({ ...BASE, ...SERIES }));
  expect(await setSeries(db)).toEqual({ PMCG1: 'PMCG', SV8: 'SV', 'SV-P': 'SV' });
  expect(await db.all("SELECT id, name, position FROM CatalogSerie WHERE lang = 'ja' ORDER BY position")).toEqual([
    { id: 'PMCG', name: 'PMCG ja', position: 0 },
    { id: 'SV', name: 'SV ja', position: 1 },
  ]);
});

it('a failing series request never fails the sync: sets simply have no series', async () => {
  const db = memoryDb();
  await migrate(db);
  await syncCatalog(db, fetcher(BASE)); // no /series endpoints at all
  expect(await setSeries(db)).toEqual({ PMCG1: null, SV8: null, 'SV-P': null });
  const partial = { ...BASE, ...SERIES };
  delete partial['/ja/series/SV'];
  await syncCatalog(db, fetcher(partial));
  expect(await setSeries(db)).toEqual({ PMCG1: 'PMCG', SV8: null, 'SV-P': null });
});

it('drops the TCG Pocket series', async () => {
  const db = memoryDb();
  await migrate(db);
  await syncCatalog(db, fetcher({ ...BASE, '/ja/series': [{ id: 'tcgp', name: 'Pocket' }, { id: 'SV', name: 'SV ja' }], '/ja/series/SV': SERIES['/ja/series/SV'] }));
  expect((await db.all<{ id: string }>("SELECT id FROM CatalogSerie WHERE lang = 'ja'")).map((r) => r.id)).toEqual(['SV']);
});
