import { memoryDb } from '../db/testDb';
import { migrate } from '../db/schema';
import type { Db } from '../db/types';
import { addCopy } from './dex';
import { filterOptions, queryCollection } from './collection';

let db: Db;
beforeEach(async () => {
  db = memoryDb();
  await migrate(db);
  await db.run("INSERT INTO CatalogSet VALUES ('sv01','en','Scarlet',NULL,NULL,NULL,9,9,NULL), ('sv01','it','Scarlatto',NULL,NULL,NULL,9,9,NULL), ('sv02','en','Paldea',NULL,NULL,NULL,9,9,NULL)");
  const cards: [string, string, string, string, string, string | null][] = [
    ['sv01-001', 'en', 'sv01', '001', 'Gengar', ' Mitsuhiro Arita '],
    ['sv01-001', 'it', 'sv01', '001', 'Gengar IT', ' Mitsuhiro Arita '],
    ['sv01-002', 'en', 'sv01', '002', 'Pikachu', 'Atsuko Nishida'],
    ['sv02-001', 'en', 'sv02', '001', 'Pheromosa & Buzzwole GX', 'mitsuhiro arita'],
    ['sv02-002', 'en', 'sv02', '002', 'Switch', null],
  ];
  for (const [id, lang, set, local, name, art] of cards) await db.run('INSERT INTO CatalogCard (id, lang, setId, localId, name, illustrator) VALUES (?,?,?,?,?,?)', [id, lang, set, local, name, art]);
  for (const [id, lang, dex] of [['sv01-001', 'en', 94], ['sv01-001', 'it', 94], ['sv01-002', 'en', 25], ['sv02-001', 'en', 794], ['sv02-001', 'en', 795], ['sv02-002', 'en', 0]] as const)
    await db.run('INSERT INTO CatalogCardDex VALUES (?,?,?)', [id, lang, dex]);
  await addCopy(db, { cardId: 'sv01-001', language: 'en', variant: 'normal' }, { now: 10 });
  await addCopy(db, { cardId: 'sv01-001', language: 'it', variant: 'holo' }, { now: 40 });
  await addCopy(db, { cardId: 'sv01-002', language: 'en', variant: 'reverse' }, { now: 20 });
  await addCopy(db, { cardId: 'sv02-001', language: 'en', variant: 'holo' }, { now: 30 });
  await addCopy(db, { cardId: 'sv02-002', language: 'en', variant: 'normal' }, { now: 5 });
});

const ids = async (rule = {}) => (await queryCollection(db, rule)).map((r) => r.cardId);

describe('queryCollection', () => {
  it('an empty rule is the whole collection, newest addition first, copies summed, shown in the latest copy language', async () => {
    const rows = await queryCollection(db, {});
    expect(rows.map((r) => [r.cardId, r.quantity, r.name])).toEqual([
      ['sv01-001', 2, 'Gengar IT'], ['sv02-001', 1, 'Pheromosa & Buzzwole GX'], ['sv01-002', 1, 'Pikachu'], ['sv02-002', 1, 'Switch'],
    ]);
  });

  it('a card missing from the catalogue is skipped, not shown broken', async () => {
    await addCopy(db, { cardId: 'gone-1', language: 'ja', variant: 'normal' });
    expect(await ids()).not.toContain('gone-1');
  });

  it('Pokémon: matches any of the card\'s dex ids (tag-team cards match each)', async () => {
    expect(await ids({ pokemon: [94] })).toEqual(['sv01-001']);
    expect(await ids({ pokemon: [795] })).toEqual(['sv02-001']);
    expect(await ids({ pokemon: [25, 794] })).toEqual(['sv02-001', 'sv01-002']);
  });

  it('artist: trimmed and case-folded, so one artist is one value', async () => {
    expect(await ids({ artists: ['mitsuhiro arita'] })).toEqual(['sv01-001', 'sv02-001']);
  });

  it('set, language and variant look at every copy (EXISTS), not only the latest', async () => {
    expect(await ids({ setIds: ['sv02'] })).toEqual(['sv02-001', 'sv02-002']);
    expect(await ids({ languages: ['en'] })).toContain('sv01-001'); // latest copy is it, but an en copy exists
    expect(await ids({ variants: ['normal'] })).toEqual(['sv01-001', 'sv02-002']);
  });

  it('AND between kinds, OR within a kind', async () => {
    expect(await ids({ artists: ['mitsuhiro arita'], setIds: ['sv02'] })).toEqual(['sv02-001']);
    expect(await ids({ setIds: ['sv01', 'sv02'], variants: ['reverse'] })).toEqual(['sv01-002']);
    expect(await ids({ pokemon: [94], variants: ['reverse'] })).toEqual([]);
  });
});

describe('filterOptions', () => {
  it('counts owned cards per value, most owned first', async () => {
    const o = await filterOptions(db, 'en');
    expect(o.sets.map((s) => [s.id, s.label, s.count])).toEqual([['sv01', 'Scarlet', 2], ['sv02', 'Paldea', 2]]);
    expect(o.artists.map((a) => [a.value, a.count])).toEqual([['mitsuhiro arita', 2], ['atsuko nishida', 1]]);
    expect(o.artists[0].label).toBe('Mitsuhiro Arita'); // trimmed display text
    expect(o.languages).toEqual([{ value: 'en', count: 4 }, { value: 'it', count: 1 }]);
    expect(o.variants.map((v) => v.value).sort()).toEqual(['holo', 'normal', 'reverse']);
  });

  it('Pokémon labels come from an owned single-Pokémon card, UI language first; tag-team only shows a number; no-Pokémon marker is left out', async () => {
    const en = await filterOptions(db, 'en');
    expect(en.pokemon.map((p) => [p.dexId, p.label])).toEqual([[25, 'Pikachu'], [94, 'Gengar'], [794, '#794'], [795, '#795']]);
    expect((await filterOptions(db, 'it')).pokemon.find((p) => p.dexId === 94)?.label).toBe('Gengar IT');
  });
});
