import { memoryDb } from '../db/testDb';
import { migrate } from '../db/schema';
import type { Db } from '../db/types';
import { getSetName, listSeriesChips, listSets, searchCards, sectionSets, type SetListItem } from './sets';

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

describe('getSetName / searchCards', () => {
  beforeEach(async () => {
    await db.run("INSERT INTO CatalogCard (id, lang, setId, localId, name) VALUES ('SV8-031','ja','SV8','031','ピカチュウex'), ('sv01-031','en','sv01','031','Pikachu'), ('sv01-040','en','sv01','040','Pikachu ex'), ('sv01-100','en','sv01','100','100% Chansey_')");
  });

  it('getSetName prefers the language, then English', async () => {
    expect(await getSetName(db, 'sv01', 'it')).toBe('Scarlatto');
    expect(await getSetName(db, 'sv01', 'ja')).toBe('Scarlet');
    expect(await getSetName(db, 'nope', 'en')).toBeNull();
  });

  it('finds by name fragment and by number', async () => {
    expect((await searchCards(db, 'pikachu')).map((c) => c.id).sort()).toEqual(['sv01-031', 'sv01-040']);
    expect((await searchCards(db, 'ピカ')).map((c) => c.id)).toEqual(['SV8-031']);
    expect((await searchCards(db, '31')).map((c) => c.id).sort()).toEqual(['SV8-031', 'sv01-031']);
  });

  it('treats % and _ literally, ignores 1-letter text, and respects the limit', async () => {
    expect((await searchCards(db, '100%')).map((c) => c.id)).toEqual(['sv01-100']);
    expect((await searchCards(db, 'y_')).map((c) => c.id)).toEqual(['sv01-100']); // a literal underscore
    expect(await searchCards(db, 'pika_hu')).toEqual([]); // not a wildcard
    expect(await searchCards(db, 'p')).toEqual([]);
    expect(await searchCards(db, 'pikachu', 1)).toHaveLength(1);
  });

  it('keeps to the languages the user collects', async () => {
    expect((await searchCards(db, '31', 30, ['ja'])).map((c) => c.id)).toEqual(['SV8-031']);
    expect((await searchCards(db, '31', 30, ['it', 'en'])).map((c) => c.id)).toEqual(['sv01-031']);
  });
});


describe('sectionSets', () => {
  const set = (id: string, owned: number, serie = 'SV', name = id): SetListItem => ({ id, lang: 'ja', name, logoUrl: null, serie, owned, total: 100, enOnly: false });
  const sets = [set('SV8', 3), set('SV7', 0), set('SV2a', 1, 'SV', 'Pokemon Card 151'), set('PMCG1', 0, 'PMCG')];

  it('puts starred sets first, then started ones, then the rest; each set once', () => {
    const r = sectionSets(sets, new Set(['ja:SV7', 'ja:SV8']));
    expect(r.map((x) => [x.kind, x.sets.map((s) => s.id)])).toEqual([
      ['favourites', ['SV8', 'SV7']],
      ['started', ['SV2a']],
      ['all', ['PMCG1']],
    ]);
  });

  it('leaves out empty sections', () => {
    expect(sectionSets([set('SV7', 0)], new Set()).map((x) => x.kind)).toEqual(['all']);
  });

  it('a favourite in another language does not count', () => {
    expect(sectionSets([set('SV7', 0)], new Set(['en:SV7']))[0].kind).toBe('all');
  });

  it('filters by series and by name or code, ignoring case', () => {
    expect(sectionSets(sets, new Set(), { serie: 'PMCG' }).flatMap((x) => x.sets.map((s) => s.id))).toEqual(['PMCG1']);
    expect(sectionSets(sets, new Set(), { query: '151' }).flatMap((x) => x.sets.map((s) => s.id))).toEqual(['SV2a']);
    expect(sectionSets(sets, new Set(), { query: 'sv8' }).flatMap((x) => x.sets.map((s) => s.id))).toEqual(['SV8']);
  });
});
