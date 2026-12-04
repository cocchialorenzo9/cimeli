import { memoryDb } from '../db/testDb';
import { migrate } from '../db/schema';
import type { Db } from '../db/types';
import { createStabilizer } from '../core/recognition/stabilizer';
import { readFrame } from '../core/recognition/resolve';
import { identifyStable, loadSetInfos } from './pipeline';

let db: Db;
const addSet = (id: string, lang: string, abbr: string | null, official: number) =>
  db.run('INSERT INTO CatalogSet (id, lang, name, abbreviation, cardCountOfficial, cardCountTotal) VALUES (?,?,?,?,?,?)', [id, lang, `Set ${id}`, abbr, official, official]);
const addCard = (id: string, lang: string, setId: string, localId: string, name: string) =>
  db.run('INSERT INTO CatalogCard (id, lang, setId, localId, name) VALUES (?,?,?,?,?)', [id, lang, setId, localId, name]);

beforeEach(async () => {
  db = memoryDb();
  await migrate(db);
  await addSet('SV8', 'ja', null, 106);
  await addSet('SV7', 'ja', null, 102);
  await addSet('sv01', 'it', 'SVI', 198);
  await addSet('sv01', 'en', 'SVI', 198);
  await addCard('SV8-031', 'ja', 'SV8', '031', 'ピカチュウex');
  await addCard('sv01-001', 'it', 'sv01', '001', 'Sprigatito');
  await addCard('sv01-001', 'en', 'sv01', '001', 'Sprigatito');
});

/** Feeds the same text three times, as a steady card would. */
async function scan(text: string, lang: 'ja' | 'it' | 'en' | null = null) {
  const sets = await loadSetInfos(db);
  const stab = createStabilizer();
  let stable = null;
  for (let i = 0; i < 3; i++) stable = stab.push(readFrame(text, sets), i);
  return stable ? identifyStable(db, stable, lang) : null;
}

describe('loadSetInfos', () => {
  it('lists ids and printed abbreviations once each, with the official count', async () => {
    const infos = await loadSetInfos(db);
    expect(infos).toEqual(expect.arrayContaining([{ id: 'SV8', official: 106 }, { id: 'sv01', official: 198 }, { id: 'SVI', official: 198 }]));
    expect(infos.filter((i) => i.id === 'SVI')).toHaveLength(1);
  });
});

describe('identifyStable', () => {
  it('a Japanese code line identifies the card in its own language', async () => {
    const r = await scan('SV8 031/106');
    expect(r).toMatchObject({ kind: 'accepted', match: { cardId: 'SV8-031', displayLang: 'ja', language: 'ja', name: 'ピカチュウex' } });
  });

  it('an Italian code line uses the printed set code and language', async () => {
    const r = await scan('SVI IT 001/198', 'it');
    expect(r).toMatchObject({ kind: 'accepted', match: { cardId: 'sv01-001', displayLang: 'it', language: 'it' } });
    const en = await scan('SVI EN 001/198', 'en');
    expect(en).toMatchObject({ kind: 'accepted', match: { cardId: 'sv01-001', displayLang: 'en', language: 'en' } });
  });

  it('without a printed language, a card that exists in several prefers Italian, never guessing a language it lacks', async () => {
    expect(await scan('SVI 001/198')).toMatchObject({ kind: 'accepted', match: { displayLang: 'it', language: 'it' } });
  });

  it('a number/total no set has is not identified', async () => {
    // total 999 exists in no set: the frame is not even read
    expect(await scan('031/999')).toBeNull();
    // total fits a set but that set has no such card number
    expect(await scan('SV8 099/106')).toEqual({ kind: 'none' });
  });
});
