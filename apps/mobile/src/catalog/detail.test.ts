import { memoryDb } from '../db/testDb';
import { migrate } from '../db/schema';
import type { Db } from '../db/types';
import { getCardDetail, priceLine, readCard } from './detail';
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
