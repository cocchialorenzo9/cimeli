import { memoryDb } from '../db/testDb';
import { migrate } from '../db/schema';
import type { Db } from '../db/types';
import { listSetCards, setCompletion } from './completion';
import { addCopy, copiesOf, removeCopy, removeOne } from './dex';
import { listScans, markScanAdded, purgeScans, recordScan, scansExpiringSoon } from './scans';

let db: Db;
const DAY = 86_400_000;
beforeEach(async () => {
  db = memoryDb();
  await migrate(db);
  await db.run("INSERT INTO CatalogSet VALUES ('sv01','it','Scarlatto',NULL,NULL,NULL,198,258,NULL), ('sv01','en','Scarlet',NULL,NULL,NULL,198,258,NULL), ('swsh3.5','en','Champions Path',NULL,NULL,NULL,73,80,NULL)");
  for (const [id, lang, set, local, name] of [
    ['sv01-001', 'it', 'sv01', '001', 'Sprigatito'], ['sv01-001', 'en', 'sv01', '001', 'Sprigatito'],
    ['sv01-002', 'it', 'sv01', '002', 'Floragato'], ['sv01-010', 'it', 'sv01', '010', 'Quaxly'],
    ['swsh3.5-1', 'en', 'swsh3.5', '1', 'Champ'], ['swsh3.5-2', 'en', 'swsh3.5', '2', 'Other'],
  ]) await db.run('INSERT INTO CatalogCard (id, lang, setId, localId, name) VALUES (?,?,?,?,?)', [id, lang, set, local, name]);
});

const base = { cardId: 'sv01-001', language: 'it' as const, variant: 'normal' };

describe('addCopy / identity key', () => {
  it('adds a new copy with quantity 1', async () => {
    const r = await addCopy(db, base, { now: 5 });
    expect(r.kind).toBe('added');
    expect(r.kind === 'added' && r.copy).toMatchObject({ quantity: 1, condition: null, addedAt: 5 });
  });

  it('same key asks for confirmation, then increments only after confirm', async () => {
    await addCopy(db, base);
    const dup = await addCopy(db, base);
    expect(dup.kind).toBe('duplicate');
    expect((await copiesOf(db, 'sv01-001'))[0].quantity).toBe(1); // never silent
    const ok = await addCopy(db, base, { confirmDuplicate: true });
    expect(ok.kind === 'incremented' && ok.copy.quantity).toBe(2);
    expect(await copiesOf(db, 'sv01-001')).toHaveLength(1);
  });

  it.each([
    ['language', { language: 'en' as const }],
    ['variant', { variant: 'reverse' }],
    ['condition', { condition: 'NM' }],
  ])('a different %s creates a new row', async (_n, change) => {
    await addCopy(db, base);
    expect((await addCopy(db, { ...base, ...change })).kind).toBe('added');
    expect(await copiesOf(db, 'sv01-001')).toHaveLength(2);
  });

  it('null condition matches only null', async () => {
    await addCopy(db, { ...base, condition: 'NM' });
    expect((await addCopy(db, base)).kind).toBe('added'); // null vs 'NM'
    expect((await addCopy(db, base)).kind).toBe('duplicate'); // null vs null
    expect((await addCopy(db, { ...base, condition: 'NM' })).kind).toBe('duplicate');
  });

  it('removeCopy deletes the row', async () => {
    const r = await addCopy(db, base);
    if (r.kind === 'added') await removeCopy(db, r.copy.id);
    expect(await copiesOf(db, 'sv01-001')).toHaveLength(0);
  });

  it('removeOne takes one off the quantity, and deletes the row at the last copy', async () => {
    const r = await addCopy(db, base);
    await addCopy(db, base, { confirmDuplicate: true });
    if (r.kind !== 'added') throw new Error('expected added');
    await removeOne(db, r.copy.id);
    expect((await copiesOf(db, 'sv01-001'))[0].quantity).toBe(1);
    await removeOne(db, r.copy.id);
    expect(await copiesOf(db, 'sv01-001')).toHaveLength(0);
  });
});

describe('completion', () => {
  it('counts owned cards (any language or variant) over cardCountTotal', async () => {
    await addCopy(db, base);
    await addCopy(db, { ...base, language: 'en' }); // same card, other language: still one owned card
    await addCopy(db, { ...base, variant: 'reverse' });
    await addCopy(db, { cardId: 'sv01-002', language: 'it', variant: 'normal' });
    expect(await setCompletion(db, 'sv01', 'it')).toMatchObject({ owned: 2, total: 258, label: '2 / 258', enOnly: false });
  });

  it('EN-only set uses the English row and is tagged', async () => {
    await addCopy(db, { cardId: 'swsh3.5-1', language: 'en', variant: 'holo' });
    expect(await setCompletion(db, 'swsh3.5', 'it')).toMatchObject({ owned: 1, total: 80, enOnly: true });
  });

  it('empty and unknown sets', async () => {
    expect(await setCompletion(db, 'sv01', 'it')).toMatchObject({ owned: 0, label: '0 / 258' });
    expect(await setCompletion(db, 'nope', 'it')).toMatchObject({ owned: 0, total: 0 });
  });
});

describe('listSetCards', () => {
  beforeEach(async () => {
    await addCopy(db, base);
    await addCopy(db, base, { confirmDuplicate: true });
  });
  it('All / Owned / Missing, numerically ordered with quantities', async () => {
    const all = await listSetCards(db, 'sv01', 'it');
    expect(all.map((c) => [c.id, c.quantity])).toEqual([['sv01-001', 2], ['sv01-002', 0], ['sv01-010', 0]]);
    expect((await listSetCards(db, 'sv01', 'it', 'owned')).map((c) => c.id)).toEqual(['sv01-001']);
    expect((await listSetCards(db, 'sv01', 'it', 'missing')).map((c) => c.id)).toEqual(['sv01-002', 'sv01-010']);
  });
  it('search by name or number', async () => {
    expect((await listSetCards(db, 'sv01', 'it', 'all', 'flora')).map((c) => c.id)).toEqual(['sv01-002']);
    expect((await listSetCards(db, 'sv01', 'it', 'all', '10')).map((c) => c.id)).toEqual(['sv01-010']);
  });
  it('EN-only set lists the English cards', async () => {
    expect((await listSetCards(db, 'swsh3.5', 'it')).map((c) => c.id)).toEqual(['swsh3.5-1', 'swsh3.5-2']);
  });
});

describe('scan history retention', () => {
  const now = 100 * DAY;
  it('purges only identified-but-unadded scans older than 30 days and returns their photos', async () => {
    const old = now - 31 * DAY;
    await recordScan(db, { cardId: 'sv01-001', photoUri: 'a.jpg', now: old }); // purged
    await recordScan(db, { cardId: 'sv01-002', photoUri: 'b.jpg', addedToDex: true, now: old }); // added: kept
    await recordScan(db, { cardId: null, photoUri: 'c.jpg', now: old }); // unidentified: kept
    await recordScan(db, { cardId: 'sv01-010', photoUri: 'd.jpg', now: now - 29 * DAY }); // young: kept
    expect(await purgeScans(db, now)).toEqual(['a.jpg']);
    expect((await listScans(db)).map((s) => s.photoUri).sort()).toEqual(['b.jpg', 'c.jpg', 'd.jpg']);
  });

  it('adding a past scan protects it from purging', async () => {
    const id = await recordScan(db, { cardId: 'sv01-001', now: now - 40 * DAY });
    await markScanAdded(db, id);
    expect(await purgeScans(db, now)).toEqual([]);
    expect(await listScans(db)).toHaveLength(1);
  });

  it('warns 3 days before: scans 27–30 days old', async () => {
    await recordScan(db, { cardId: 'sv01-001', photoUri: 'soon.jpg', now: now - 28 * DAY });
    await recordScan(db, { cardId: 'sv01-002', now: now - 20 * DAY });
    await recordScan(db, { cardId: null, now: now - 28 * DAY }); // unidentified never warned
    await recordScan(db, { cardId: 'sv01-010', now: now - 31 * DAY }); // already due: purged, not warned
    expect((await scansExpiringSoon(db, now)).map((s) => s.photoUri)).toEqual(['soon.jpg']);
  });
});
