import { memoryDb } from '../db/testDb';
import { migrate } from '../db/schema';
import type { Db } from '../db/types';
import { favKey, getCardLangs, getFavSets, getLangOrder, setCardLangs, setLangOrder, toggleFavSet } from './prefs';

let db: Db;
beforeEach(async () => {
  db = memoryDb();
  await migrate(db);
});

describe('card languages', () => {
  it('defaults to every language', async () => {
    expect(await getCardLangs(db)).toEqual(['ja', 'it', 'en']);
  });

  it('saves a choice in catalogue order', async () => {
    await setCardLangs(db, ['en', 'ja']);
    expect(await getCardLangs(db)).toEqual(['ja', 'en']);
  });

  it('refuses to turn off the last language', async () => {
    await setCardLangs(db, ['it']);
    expect(await setCardLangs(db, [])).toEqual(['it']);
    expect(await getCardLangs(db)).toEqual(['it']);
  });
});

describe('language order', () => {
  it('defaults to catalogue order', async () => {
    expect(await getLangOrder(db)).toEqual(['ja', 'it', 'en']);
  });

  it('card languages follow the saved order', async () => {
    await setLangOrder(db, ['en', 'ja', 'it']);
    expect(await getCardLangs(db)).toEqual(['en', 'ja', 'it']);
    await setCardLangs(db, ['ja', 'en']);
    expect(await getCardLangs(db)).toEqual(['en', 'ja']);
  });

  it('fills in languages missing from a saved order and drops duplicates', async () => {
    expect(await setLangOrder(db, ['it', 'it'])).toEqual(['it', 'ja', 'en']);
    await db.run("UPDATE Meta SET value = 'xx,en' WHERE key = 'cardLangOrder'");
    expect(await getLangOrder(db)).toEqual(['en', 'ja', 'it']);
  });
});

describe('favourite sets', () => {
  it('toggles per language and set', async () => {
    await toggleFavSet(db, 'ja', 'SV2a');
    await toggleFavSet(db, 'en', 'sv03.5');
    expect(await getFavSets(db)).toEqual(new Set([favKey('ja', 'SV2a'), favKey('en', 'sv03.5')]));
    await toggleFavSet(db, 'ja', 'SV2a');
    expect(await getFavSets(db)).toEqual(new Set([favKey('en', 'sv03.5')]));
  });

  it('survives a damaged stored value', async () => {
    await db.run("INSERT INTO Meta VALUES ('favSets', 'not json')");
    expect(await getFavSets(db)).toEqual(new Set());
  });
});
