import { memoryDb } from '../db/testDb';
import { migrate } from '../db/schema';
import type { Db } from '../db/types';
import { backfillOwnedDetails, getCardDetail, priceLine, readCard } from './detail';
import type { FetchJson } from './tcgdex';

let db: Db;
beforeEach(async () => {
  db = memoryDb();
  await migrate(db);
  await db.run("INSERT INTO CatalogCard (id, lang, setId, localId, name, imageUrl) VALUES ('SV8-031','ja','SV8','031','Pikachu ex','https://img/031')");
});

const DETAIL = {
  illustrator: 'rika', rarity: 'Uncommon',
  variants: { normal: true, holo: false, reverse: true, firstEdition: false, wPromo: false },
  pricing: { cardmarket: { updated: '2026-11-30T22:24:05.867Z', unit: 'EUR', trend: 0.04, low: 0.02 }, tcgplayer: null },
};

describe('getCardDetail', () => {
  it('fetches once, stores the detail and serves it from the catalogue within a day', async () => {
    const fetchJson = jest.fn<ReturnType<FetchJson>, Parameters<FetchJson>>(async () => DETAIL);
    const first = await getCardDetail(db, 'SV8-031', 'ja', fetchJson, { now: () => 1000 });
    expect(fetchJson).toHaveBeenCalledWith('/ja/cards/SV8-031');
    expect(first).toMatchObject({ illustrator: 'rika', rarity: 'Uncommon', variants: ['normal', 'reverse'], fetchedAt: 1000, price: { trend: 0.04, low: 0.02, unit: 'EUR' } });
    await getCardDetail(db, 'SV8-031', 'ja', fetchJson, { now: () => 1000 + 60_000 });
    expect(fetchJson).toHaveBeenCalledTimes(1);
    await getCardDetail(db, 'SV8-031', 'ja', fetchJson, { now: () => 1000 + 25 * 3_600_000 }); // older than a day: refresh
    expect(fetchJson).toHaveBeenCalledTimes(2);
  });

  it('offline: returns what the catalogue has and never throws, even with a stale copy', async () => {
    const offline: FetchJson = () => Promise.reject(new Error('offline'));
    expect(await getCardDetail(db, 'SV8-031', 'ja', offline)).toMatchObject({ name: 'Pikachu ex', variants: [], price: null, fetchedAt: null });
    await getCardDetail(db, 'SV8-031', 'ja', async () => DETAIL, { now: () => 1 });
    const stale = await getCardDetail(db, 'SV8-031', 'ja', offline, { now: () => 10 * 86_400_000 });
    expect(stale).toMatchObject({ illustrator: 'rika', fetchedAt: 1 });
  });

  it('a garbage reply leaves the card untouched', async () => {
    expect(await getCardDetail(db, 'SV8-031', 'ja', async () => null)).toMatchObject({ illustrator: null, fetchedAt: null });
  });

  it('returns null for a card that is not in the catalogue, without fetching', async () => {
    const fetchJson = jest.fn(async () => DETAIL);
    expect(await getCardDetail(db, 'nope-1', 'ja', fetchJson)).toBeNull();
    expect(fetchJson).not.toHaveBeenCalled();
  });

  it('keeps one row per language separate', async () => {
    await db.run("INSERT INTO CatalogCard (id, lang, setId, localId, name) VALUES ('SV8-031','en','SV8','031','Pikachu ex')");
    await getCardDetail(db, 'SV8-031', 'ja', async () => DETAIL);
    expect((await readCard(db, 'SV8-031', 'en'))?.fetchedAt).toBeNull();
  });
});

describe('priceLine', () => {
  it.each([
    ['null pricing', null],
    ['no cardmarket', JSON.stringify({ cardmarket: null, tcgplayer: null })],
    ['null trend', JSON.stringify({ cardmarket: { trend: null, low: 1 } })],
    ['zero trend (TCGdex placeholder), never shown as 0', JSON.stringify({ cardmarket: { trend: 0, low: 0 } })],
    ['not JSON', 'oops'],
  ])('%s -> no price', (_n, json) => expect(priceLine(json as string | null)).toBeNull());

  it('keeps trend and low; a zero low is dropped', () => {
    expect(priceLine(JSON.stringify({ cardmarket: { trend: 1.12, low: 0.5, unit: 'EUR', updated: 'x' } }))).toEqual({ trend: 1.12, low: 0.5, unit: 'EUR', updated: 'x' });
    expect(priceLine(JSON.stringify({ cardmarket: { trend: 1.12, low: 0 } }))?.low).toBeNull();
  });
});

const dexRows = (cardId = 'SV8-031') => db.all<{ lang: string; dexId: number }>('SELECT lang, dexId FROM CatalogCardDex WHERE cardId = ? ORDER BY dexId', [cardId]);

describe('dex ids', () => {
  it('stores one row per Pokémon, so a tag-team card matches each', async () => {
    await getCardDetail(db, 'SV8-031', 'ja', async () => ({ ...DETAIL, dexId: [794, 795] }));
    expect(await dexRows()).toEqual([{ lang: 'ja', dexId: 794 }, { lang: 'ja', dexId: 795 }]);
  });

  it('a Trainer or Energy card (no dexId) gets a marker row so it is not fetched forever', async () => {
    const fetchJson = jest.fn(async () => DETAIL);
    await getCardDetail(db, 'SV8-031', 'ja', fetchJson, { now: () => 1 });
    expect(await dexRows()).toEqual([{ lang: 'ja', dexId: 0 }]);
    await getCardDetail(db, 'SV8-031', 'ja', fetchJson, { now: () => 2 });
    expect(fetchJson).toHaveBeenCalledTimes(1);
  });

  it('a card fetched before dex ids were stored counts as stale even inside the 24h window', async () => {
    await db.run("UPDATE CatalogCard SET detailFetchedAt = 1000 WHERE id = 'SV8-031'");
    const fetchJson = jest.fn(async () => ({ ...DETAIL, dexId: [25] }));
    await getCardDetail(db, 'SV8-031', 'ja', fetchJson, { now: () => 2000 });
    expect(fetchJson).toHaveBeenCalledTimes(1);
    expect(await dexRows()).toEqual([{ lang: 'ja', dexId: 25 }]);
  });

  it('a refresh replaces the rows instead of piling up', async () => {
    await getCardDetail(db, 'SV8-031', 'ja', async () => ({ ...DETAIL, dexId: [25] }), { now: () => 1 });
    await getCardDetail(db, 'SV8-031', 'ja', async () => ({ ...DETAIL, dexId: [26] }), { now: () => 1 + 25 * 3_600_000 });
    expect(await dexRows()).toEqual([{ lang: 'ja', dexId: 26 }]);
  });

  it('survives a catalogue re-sync (the card rows are deleted and re-inserted)', async () => {
    await getCardDetail(db, 'SV8-031', 'ja', async () => ({ ...DETAIL, dexId: [25] }));
    await db.exec("DELETE FROM CatalogCard; INSERT INTO CatalogCard (id, lang, setId, localId, name) VALUES ('SV8-031','ja','SV8','031','Pikachu ex');");
    expect(await dexRows()).toEqual([{ lang: 'ja', dexId: 25 }]);
  });
});

describe('backfillOwnedDetails', () => {
  beforeEach(async () => {
    await db.run("INSERT INTO CatalogCard (id, lang, setId, localId, name) VALUES ('SV8-032','ja','SV8','032','Raichu'), ('SV8-033','ja','SV8','033','Eevee'), ('SV8-099','ja','SV8','099','Not mine')");
    for (const c of ['SV8-031', 'SV8-032', 'SV8-033']) await db.run('INSERT INTO OwnedCopy (cardId, language, variant, quantity, addedAt) VALUES (?,?,?,1,1)', [c, 'ja', 'normal']);
  });

  it('fetches only owned cards that lack details, and reports progress', async () => {
    const fetchJson = jest.fn(async (path: string) => ({ ...DETAIL, dexId: [Number(path.slice(-2))] }));
    const progress: [number, number][] = [];
    const r = await backfillOwnedDetails(db, fetchJson, { onProgress: (done, total) => progress.push([done, total]) });
    expect(r).toEqual({ done: 3, failed: 0 });
    expect(fetchJson).not.toHaveBeenCalledWith('/ja/cards/SV8-099');
    expect(progress[0]).toEqual([0, 3]);
    expect(progress[progress.length - 1]).toEqual([3, 3]);
    const again = jest.fn(async () => DETAIL);
    expect(await backfillOwnedDetails(db, again)).toEqual({ done: 0, failed: 0 });
    expect(again).not.toHaveBeenCalled(); // resumable: nothing left
  });

  it('offline: nothing throws, failed cards are counted and retried next time', async () => {
    const offline = jest.fn(() => Promise.reject(new Error('offline')));
    expect(await backfillOwnedDetails(db, offline)).toEqual({ done: 0, failed: 3 });
    expect(await backfillOwnedDetails(db, async () => ({ ...DETAIL, dexId: [1] }))).toEqual({ done: 3, failed: 0 });
  });

  it('runs at most 3 requests at a time', async () => {
    for (let i = 40; i < 46; i++) {
      await db.run("INSERT INTO CatalogCard (id, lang, setId, localId, name) VALUES (?,?,?,?,?)", [`SV8-0${i}`, 'ja', 'SV8', `0${i}`, 'x']);
      await db.run('INSERT INTO OwnedCopy (cardId, language, variant, quantity, addedAt) VALUES (?,?,?,1,1)', [`SV8-0${i}`, 'ja', 'normal']);
    }
    let live = 0; let peak = 0;
    await backfillOwnedDetails(db, async () => { live++; peak = Math.max(peak, live); await new Promise((r) => setTimeout(r, 5)); live--; return DETAIL; });
    expect(peak).toBe(3);
  });

  it('re-triggers after a catalogue re-sync wiped the detail columns', async () => {
    await backfillOwnedDetails(db, async () => ({ ...DETAIL, dexId: [1] }));
    await db.exec("UPDATE CatalogCard SET detailFetchedAt = NULL, illustrator = NULL WHERE id = 'SV8-031'");
    const fetchJson = jest.fn(async () => ({ ...DETAIL, dexId: [1] }));
    expect(await backfillOwnedDetails(db, fetchJson)).toEqual({ done: 1, failed: 0 });
    expect(fetchJson).toHaveBeenCalledWith('/ja/cards/SV8-031');
  });

  it('can be stopped', async () => {
    const ctl = new AbortController();
    const fetchJson = jest.fn(async () => { ctl.abort(); return DETAIL; });
    await backfillOwnedDetails(db, fetchJson, { signal: ctl.signal });
    expect(fetchJson.mock.calls.length).toBeLessThanOrEqual(3);
  });
});
