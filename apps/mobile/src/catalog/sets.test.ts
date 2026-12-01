import { memoryDb } from '../db/testDb';
import { migrate } from '../db/schema';
import type { Db } from '../db/types';
import { listSeriesChips, listSets } from './sets';

let db: Db;
const addSet = (id: string, lang: string, name: string, serie: string | null, total = 10) =>
  db.run('INSERT INTO CatalogSet (id, lang, name, serie, cardCountOfficial, cardCountTotal) VALUES (?,?,?,?,?,?)', [id, lang, name, serie, total, total]);
const addCard = (id: string, lang: string, setId: string) =>
  db.run('INSERT INTO CatalogCard (id, lang, setId, localId, name) VALUES (?,?,?,?,?)', [id, lang, setId, id.split('-').pop()!, id]);
const own = (cardId: string, variant = 'normal') =>
  db.run('INSERT INTO OwnedCopy (cardId, language, variant, quantity, addedAt) VALUES (?,?,?,1,0)', [cardId, 'ja', variant]);

beforeEach(async () => {
  db = memoryDb();
  await migrate(db);
  // inserted oldest -> newest, as the catalogue sync does
  await addSet('PMCG1', 'ja', 'Oldest ja', 'PMCG', 102);
  await addSet('SV1', 'ja', 'Older ja', 'SV', 100);
  await addSet('SV8', 'ja', 'Newest ja', 'SV', 106);
  await addSet('sv01', 'it', 'Scarlatto', 'sv', 198);
  await addSet('sv01', 'en', 'Scarlet', 'sv', 198);
  await addSet('swsh3.5', 'en', 'Champions Path', 'swsh', 73);
});

describe('listSets', () => {
  it('lists only the chosen language, newest first', async () => {
    expect((await listSets(db, 'ja')).map((s) => s.id)).toEqual(['SV8', 'SV1', 'PMCG1']);
    expect((await listSets(db, 'en')).map((s) => s.id)).toEqual(['swsh3.5', 'sv01']);
  });

  it('Italian also lists English-only sets, tagged', async () => {
    const it = await listSets(db, 'it');
    expect(it.map((s) => [s.id, s.lang, s.enOnly])).toEqual([['sv01', 'it', false], ['swsh3.5', 'en', true]]);
  });

  it('counts a card as owned once, in any language or variant', async () => {
    await addCard('SV8-001', 'ja', 'SV8');
    await addCard('SV8-002', 'ja', 'SV8');
    await own('SV8-001', 'normal');
    await own('SV8-001', 'holo');
    const sv8 = (await listSets(db, 'ja')).find((s) => s.id === 'SV8')!;
    expect([sv8.owned, sv8.total]).toEqual([1, 106]);
    expect((await listSets(db, 'ja')).find((s) => s.id === 'SV1')!.owned).toBe(0);
  });
});

describe('listSeriesChips', () => {
  beforeEach(async () => {
    const s = (id: string, lang: string, name: string, pos: number) => db.run('INSERT INTO CatalogSerie VALUES (?,?,?,?)', [id, lang, name, pos]);
    await s('PMCG', 'ja', 'PMCG ja', 0); await s('SV', 'ja', 'SV ja', 1);
    await s('sv', 'it', 'Scarlatto e Violetto', 5); await s('sv', 'en', 'Scarlet & Violet', 5); await s('swsh', 'en', 'Sword & Shield', 4);
  });

  it('shows only series that have a set, newest series first', async () => {
    expect(await listSeriesChips(db, 'ja', await listSets(db, 'ja'))).toEqual([{ id: 'SV', name: 'SV ja' }, { id: 'PMCG', name: 'PMCG ja' }]);
  });

  it('uses the chosen language for names and falls back to English', async () => {
    expect(await listSeriesChips(db, 'it', await listSets(db, 'it'))).toEqual([{ id: 'sv', name: 'Scarlatto e Violetto' }, { id: 'swsh', name: 'Sword & Shield' }]);
  });

  it('is empty when no set has a series', async () => {
    expect(await listSeriesChips(db, 'ja', [])).toEqual([]);
  });
});
