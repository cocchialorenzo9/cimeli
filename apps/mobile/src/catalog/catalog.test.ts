import { memoryDb } from '../db/testDb';
import { migrate } from '../db/schema';
import type { Db } from '../db/types';
import { parseCardId } from './cardId';
import { enrichSets, syncCatalog } from './sync';
import type { FetchJson } from './tcgdex';

describe('parseCardId', () => {
  const sets = new Set(['exu', 'swsh3.5', 'SV2a', 'svp', 'P', 'P-A']);
  it.each([
    ['exu-!', 'exu', '!'],
    ['swsh3.5-1', 'swsh3.5', '1'],
    ['SV2a-006', 'SV2a', '006'],
    ['P-A-001', 'P-A', '001'], // set id containing a dash: longest known prefix wins
    ['P-001', 'P', '001'],
  ])('%s -> %s / %s', (id, setId, localId) => expect(parseCardId(id, sets)).toEqual({ setId, localId }));

  it('returns null for unknown sets or an empty local id', () => {
    expect(parseCardId('zzz-1', sets)).toBeNull();
    expect(parseCardId('exu-', sets)).toBeNull();
    expect(parseCardId('nodash', sets)).toBeNull();
  });
});

const set = (id: string, official: number, total = official) => ({ id, name: `Set ${id}`, logo: `https://x/${id}`, cardCount: { official, total } });
const card = (id: string, name = 'Card') => ({ id, localId: id.split('-').pop(), name, image: `https://img/${id}` });

const DATA: Record<string, unknown> = {
  '/en/series/tcgp': { id: 'tcgp', sets: [{ id: 'A1' }, { id: 'P-A' }] },
  '/ja/sets': [set('SV2a', 165), set('A1', 286)],
  '/ja/cards': [card('SV2a-006', 'リザードンex'), card('A1-001', 'Pocket')],
  '/it/sets': [set('sv01', 198, 258), set('exu', 28), set('P-A', 10)],
  '/it/cards': [card('sv01-001'), card('exu-!', 'Unown'), card('P-A-001'), card('ghost-1')],
  '/en/sets': [set('sv01', 198, 258), set('swsh3.5', 73)],
  '/en/cards': [card('sv01-001'), card('swsh3.5-1')],
  '/it/sets/sv01': { id: 'sv01', abbreviation: { official: 'SVI' }, releaseDate: '2023-03-31', serie: { id: 'sv' } },
  '/en/sets/sv01': { id: 'sv01', abbreviation: { official: 'SVI' }, releaseDate: '2023-03-31', serie: { id: 'sv' } },
};
const fetchOk: FetchJson = async (p) => {
  if (!(p in DATA)) throw new Error('404 ' + p);
  return DATA[p];
};

let db: Db;
beforeEach(async () => { db = memoryDb(); await migrate(db); });
const count = async (t: string) => (await db.all<{ n: number }>(`SELECT count(*) n FROM ${t}`))[0].n;

describe('syncCatalog', () => {
  it('writes ja + it + en, parses odd ids, drops TCG Pocket and orphan cards', async () => {
    const r = await syncCatalog(db, fetchOk, { now: () => 42 });
    expect(r).toEqual({ sets: 5, cards: 5, skippedCards: 3 }); // sets: SV2a, sv01, exu, sv01, swsh3.5
    const ids = (await db.all<{ id: string; lang: string; setId: string; localId: string }>('SELECT id, lang, setId, localId FROM CatalogCard ORDER BY lang, id'));
    expect(ids).toContainEqual({ id: 'exu-!', lang: 'it', setId: 'exu', localId: '!' });
    expect(ids).toContainEqual({ id: 'swsh3.5-1', lang: 'en', setId: 'swsh3.5', localId: '1' });
    expect(ids).toContainEqual({ id: 'SV2a-006', lang: 'ja', setId: 'SV2a', localId: '006' });
    expect(ids.some((c) => c.id.startsWith('A1-') || c.id.startsWith('P-A-'))).toBe(false);
    expect((await db.all('SELECT * FROM CatalogSet WHERE id IN (?, ?)', ['A1', 'P-A'])).length).toBe(0);
    expect((await db.all<{ value: string }>("SELECT value FROM Meta WHERE key = 'catalogSyncedAt'"))[0].value).toBe('42');
  });

  it('stores official and total counts separately', async () => {
    await syncCatalog(db, fetchOk);
    const [s] = await db.all<{ cardCountOfficial: number; cardCountTotal: number }>("SELECT * FROM CatalogSet WHERE id = 'sv01' AND lang = 'it'");
    expect([s.cardCountOfficial, s.cardCountTotal]).toEqual([198, 258]);
  });

  it('a failed download leaves the previous catalogue intact', async () => {
    await syncCatalog(db, fetchOk);
    const before = await count('CatalogCard');
    const flaky: FetchJson = async (p) => { if (p === '/en/cards') throw new Error('network dropped'); return fetchOk(p); };
    await expect(syncCatalog(db, flaky)).rejects.toThrow('network dropped');
    expect(await count('CatalogCard')).toBe(before);
    expect(await count('CatalogSet')).toBe(5);
  });

  it('a failed first sync leaves zero rows', async () => {
    const flaky: FetchJson = async (p) => { if (p === '/it/cards') throw new Error('boom'); return fetchOk(p); };
    await expect(syncCatalog(db, flaky)).rejects.toThrow();
    expect(await count('CatalogSet')).toBe(0);
    expect(await count('CatalogCard')).toBe(0);
  });

  it('a write error halfway through the transaction rolls everything back', async () => {
    await syncCatalog(db, fetchOk);
    const bad: FetchJson = async (p) => (p === '/en/cards' ? [card('sv01-001'), card('sv01-001')] : fetchOk(p)); // duplicate primary key
    await expect(syncCatalog(db, bad)).rejects.toThrow();
    expect(await count('CatalogCard')).toBe(5); // old catalogue still there
  });

  it('rejects a malformed response instead of writing it', async () => {
    const bad: FetchJson = async (p) => (p === '/ja/cards' ? { error: 'x' } : fetchOk(p));
    await expect(syncCatalog(db, bad)).rejects.toThrow('Unexpected response');
    expect(await count('CatalogCard')).toBe(0);
  });

  it('refuses to sync when the TCG Pocket list cannot be fetched (would leak digital cards)', async () => {
    const bad: FetchJson = async (p) => { if (p.includes('series')) throw new Error('down'); return fetchOk(p); };
    await expect(syncCatalog(db, bad)).rejects.toThrow('down');
    expect(await count('CatalogSet')).toBe(0);
  });
});

describe('enrichSets', () => {
  it('adds abbreviation and release date for it/en SV sets, skipping failures', async () => {
    await syncCatalog(db, fetchOk);
    const n = await enrichSets(db, fetchOk);
    expect(n).toBe(2);
    const rows = await db.all<{ lang: string; abbreviation: string; releaseDate: string }>("SELECT lang, abbreviation, releaseDate FROM CatalogSet WHERE id = 'sv01' ORDER BY lang");
    expect(rows).toEqual([{ lang: 'en', abbreviation: 'SVI', releaseDate: '2023-03-31' }, { lang: 'it', abbreviation: 'SVI', releaseDate: '2023-03-31' }]);
    const exu = await db.all<{ abbreviation: string | null }>("SELECT abbreviation FROM CatalogSet WHERE id = 'exu'");
    expect(exu[0].abbreviation).toBeNull();
  });

  it('a failed detail request does not break the catalogue', async () => {
    await syncCatalog(db, fetchOk);
    const n = await enrichSets(db, async () => { throw new Error('x'); });
    expect(n).toBe(0);
    expect(await count('CatalogSet')).toBe(5);
  });
});
