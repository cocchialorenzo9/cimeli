import { memoryDb } from '../db/testDb';
import { migrate } from '../db/schema';
import type { Db } from '../db/types';
import {
  addPick, BinderNameError, binderPage, bindersJoining, createPicksBinder, createSetBinder, deleteBinder, listBinders,
  pageCount, pageOf, PAGE_SIZE, removePick, renameBinder, reorderPicks, suggestSetBinders,
} from './binders';
import { addCopy } from './dex';

let db: Db;
beforeEach(async () => {
  db = memoryDb();
  await migrate(db);
  await db.run("INSERT INTO CatalogSet VALUES ('sv01','it','Scarlatto',NULL,NULL,NULL,3,3,NULL), ('sv01','en','Scarlet',NULL,NULL,NULL,3,3,NULL), ('swsh3.5','en','Champions Path',NULL,NULL,NULL,2,2,NULL)");
  for (const [id, lang, set, local, name] of [
    ['sv01-001', 'it', 'sv01', '001', 'Sprigatito'], ['sv01-001', 'en', 'sv01', '001', 'Sprigatito EN'],
    ['sv01-002', 'it', 'sv01', '002', 'Floragato'], ['sv01-010', 'it', 'sv01', '010', 'Quaxly'],
    ['swsh3.5-1', 'en', 'swsh3.5', '1', 'Champ'], ['swsh3.5-2', 'en', 'swsh3.5', '2', 'Other'],
  ]) await db.run('INSERT INTO CatalogCard (id, lang, setId, localId, name) VALUES (?,?,?,?,?)', [id, lang, set, local, name]);
});

const own = (cardId: string, language: 'it' | 'en' | 'ja' = 'it', variant = 'normal') => addCopy(db, { cardId, language, variant });

describe('createSetBinder', () => {
  it('writes one row and derives its pockets from the catalogue, in printed order', async () => {
    const id = await createSetBinder(db, { name: 'Scarlatto', setId: 'sv01', lang: 'it' });
    expect(await db.all('SELECT * FROM BinderSlot')).toEqual([]); // nothing copied
    const page = await binderPage(db, id, 'it');
    expect(page.status).toBe('ok');
    expect(page.pockets.map((p) => p.cardId)).toEqual(['sv01-001', 'sv01-002', 'sv01-010']);
    expect([page.owned, page.total]).toEqual([0, 3]);
  });

  it('rejects an empty or duplicate name, ignoring case and spaces', async () => {
    await createSetBinder(db, { name: 'Scarlatto', setId: 'sv01', lang: 'it' });
    await expect(createSetBinder(db, { name: '   ', setId: 'sv01', lang: 'it' })).rejects.toMatchObject({ reason: 'empty' });
    await expect(createSetBinder(db, { name: ' scarlatto ', setId: 'sv01', lang: 'en' })).rejects.toBeInstanceOf(BinderNameError);
    await expect(createPicksBinder(db, 'SCARLATTO')).rejects.toMatchObject({ reason: 'duplicate' });
  });

  it('uses the English rows and says so when the set has no row in the binder language', async () => {
    const id = await createSetBinder(db, { name: 'Champs', setId: 'swsh3.5', lang: 'it' });
    const page = await binderPage(db, id, 'it');
    expect(page.pockets).toHaveLength(2);
    expect(page.enOnly).toBe(true);
  });

  it('reports a set that left the catalogue instead of failing; the binder survives', async () => {
    const id = await createSetBinder(db, { name: 'Gone', setId: 'nope', lang: 'it' });
    const page = await binderPage(db, id, 'it');
    expect(page.status).toBe('setMissing');
    expect(page.pockets).toEqual([]);
    await renameBinder(db, id, 'Still here');
    expect((await listBinders(db, 'it'))[0].binder.name).toBe('Still here');
  });
});

describe('what fills a pocket', () => {
  it('any copy of the card counts, whatever language or variant (same as the Sets ring)', async () => {
    const id = await createSetBinder(db, { name: 'Scarlatto', setId: 'sv01', lang: 'it' });
    await own('sv01-001', 'en', 'holo');
    const page = await binderPage(db, id, 'it');
    expect(page.pockets.map((p) => p.owned)).toEqual([true, false, false]);
    expect(page.owned).toBe(1);
  });

  it('total is the pockets rendered, even when the catalogue total says otherwise (A4)', async () => {
    await db.run("UPDATE CatalogSet SET cardCountTotal = 258 WHERE id = 'sv01'");
    const id = await createSetBinder(db, { name: 'Scarlatto', setId: 'sv01', lang: 'it' });
    await own('sv01-002');
    const page = await binderPage(db, id, 'it');
    expect([page.owned, page.total]).toEqual([1, 3]);
    expect((await listBinders(db, 'it'))[0]).toMatchObject({ owned: 1, total: 3 });
  });

  it('cards added to the set by a later sync show up with no binder write', async () => {
    const id = await createSetBinder(db, { name: 'Scarlatto', setId: 'sv01', lang: 'it' });
    await db.run("INSERT INTO CatalogCard (id, lang, setId, localId, name) VALUES ('sv01-011','it','sv01','011','New')");
    expect((await binderPage(db, id, 'it')).total).toBe(4);
  });
});

describe('picked binders', () => {
  it('keeps picks in the order they were added, numbered densely', async () => {
    const id = await createPicksBinder(db, 'Favourites');
    expect(await addPick(db, id, 'sv01-010')).toBe('added');
    expect(await addPick(db, id, 'sv01-001')).toBe('added');
    expect(await db.all('SELECT position, cardId FROM BinderSlot WHERE binderId = ? ORDER BY position', [id])).toEqual([
      { position: 0, cardId: 'sv01-010' }, { position: 1, cardId: 'sv01-001' },
    ]);
  });

  it('refuses the same card twice', async () => {
    const id = await createPicksBinder(db, 'Favourites');
    await addPick(db, id, 'sv01-001');
    expect(await addPick(db, id, 'sv01-001')).toBe('duplicate');
    expect(await db.all('SELECT * FROM BinderSlot')).toHaveLength(1);
  });

  it('removing a pick renumbers the rest', async () => {
    const id = await createPicksBinder(db, 'Favourites');
    for (const c of ['sv01-001', 'sv01-002', 'sv01-010']) await addPick(db, id, c);
    await removePick(db, id, 'sv01-002');
    expect(await db.all('SELECT position, cardId FROM BinderSlot ORDER BY position')).toEqual([
      { position: 0, cardId: 'sv01-001' }, { position: 1, cardId: 'sv01-010' },
    ]);
  });

  it('reorder persists and ignores cards that are not picks', async () => {
    const id = await createPicksBinder(db, 'Favourites');
    for (const c of ['sv01-001', 'sv01-002', 'sv01-010']) await addPick(db, id, c);
    await reorderPicks(db, id, ['sv01-010', 'zzz', 'sv01-001', 'sv01-002']);
    expect((await binderPage(db, id, 'it')).pockets.map((p) => p.cardId)).toEqual(['sv01-010', 'sv01-001', 'sv01-002']);
  });

  it('a pick whose catalogue row vanished after a sync is skipped, not shown broken', async () => {
    const id = await createPicksBinder(db, 'Favourites');
    await addPick(db, id, 'sv01-001');
    await addPick(db, id, 'gone-1');
    const page = await binderPage(db, id, 'it');
    expect(page.pockets.map((p) => p.cardId)).toEqual(['sv01-001']);
    expect(page.total).toBe(1);
  });

  it('shows each card in the binder language, else English', async () => {
    const id = await createPicksBinder(db, 'Favourites');
    await addPick(db, id, 'sv01-001');
    await addPick(db, id, 'swsh3.5-1');
    expect((await binderPage(db, id, 'en')).pockets.map((p) => p.name)).toEqual(['Sprigatito EN', 'Champ']);
    expect((await binderPage(db, id, 'it')).pockets.map((p) => p.name)).toEqual(['Sprigatito', 'Champ']);
  });

  it('an empty picked binder is 0 of 0', async () => {
    const id = await createPicksBinder(db, 'Empty');
    expect(await binderPage(db, id, 'it')).toMatchObject({ status: 'ok', pockets: [], owned: 0, total: 0 });
  });
});

describe('deleteBinder', () => {
  it('removes the binder and its slots, leaving the others intact', async () => {
    const a = await createPicksBinder(db, 'A');
    const b = await createPicksBinder(db, 'B');
    await addPick(db, a, 'sv01-001');
    await addPick(db, b, 'sv01-001');
    await deleteBinder(db, a);
    expect((await listBinders(db, 'it')).map((x) => x.binder.name)).toEqual(['B']);
    expect(await db.all('SELECT binderId FROM BinderSlot')).toEqual([{ binderId: b }]);
  });

  it('is all or nothing: a failure while deleting leaves everything in place', async () => {
    const a = await createPicksBinder(db, 'A');
    await addPick(db, a, 'sv01-001');
    await db.exec('CREATE TRIGGER no_delete BEFORE DELETE ON Binder BEGIN SELECT RAISE(ABORT, "no"); END;');
    await expect(deleteBinder(db, a)).rejects.toThrow();
    expect(await db.all('SELECT * FROM BinderSlot')).toHaveLength(1);
  });
});

describe('listBinders', () => {
  it('lists oldest first with progress per binder, any copy counted', async () => {
    const s = await createSetBinder(db, { name: 'Scarlatto', setId: 'sv01', lang: 'it' }, 1);
    const p = await createPicksBinder(db, 'Picks', 2);
    await addPick(db, p, 'sv01-001');
    await addPick(db, p, 'swsh3.5-1');
    await own('sv01-001', 'en');
    const rows = await listBinders(db, 'it');
    expect(rows.map((r) => [r.binder.id, r.owned, r.total])).toEqual([[s, 1, 3], [p, 1, 2]]);
  });
});

describe('bindersJoining', () => {
  it('finds the set binder of the same set and language, and every picked binder holding the card', async () => {
    const it = await createSetBinder(db, { name: 'Scarlatto', setId: 'sv01', lang: 'it' });
    await createSetBinder(db, { name: 'Scarlet', setId: 'sv01', lang: 'en' }); // the card exists in en too
    const other = await createSetBinder(db, { name: 'Champs', setId: 'swsh3.5', lang: 'en' });
    const picks = await createPicksBinder(db, 'Picks');
    await addPick(db, picks, 'sv01-002');
    const joined = (await bindersJoining(db, 'sv01-002')).map((b) => b.id);
    expect(joined).toContain(it);
    expect(joined).toContain(picks);
    expect(joined).not.toContain(other);
    expect((await bindersJoining(db, 'sv01-001')).map((b) => b.id)).not.toContain(picks);
  });
});

describe('bindersJoining with the English fallback', () => {
  it('an it binder of an English-only set still joins its cards', async () => {
    const id = await createSetBinder(db, { name: 'Champs', setId: 'swsh3.5', lang: 'it' });
    expect((await bindersJoining(db, 'swsh3.5-1')).map((b) => b.id)).toEqual([id]);
  });
});

describe('suggestSetBinders', () => {
  it('suggests sets the user has started and has no binder for', async () => {
    await own('sv01-001');
    await own('swsh3.5-1', 'en');
    await createSetBinder(db, { name: 'Champs', setId: 'swsh3.5', lang: 'en' });
    const s = await suggestSetBinders(db, 'it');
    expect(s.map((x) => [x.setId, x.lang, x.owned])).toEqual([['sv01', 'it', 1]]);
  });
});

describe('catalogue re-sync', () => {
  it('binders keep working: ids only are stored, and the set binder picks up what the new catalogue has', async () => {
    const set = await createSetBinder(db, { name: 'Scarlatto', setId: 'sv01', lang: 'it' });
    const picks = await createPicksBinder(db, 'Picks');
    await addPick(db, picks, 'sv01-001');
    await own('sv01-001');
    // what sync.ts does: delete every catalogue row, insert again (now with one more card)
    await db.exec('DELETE FROM CatalogCard; DELETE FROM CatalogSet;');
    await db.run("INSERT INTO CatalogSet VALUES ('sv01','it','Scarlatto',NULL,NULL,NULL,4,4,NULL)");
    for (const n of ['001', '002', '010', '011']) await db.run('INSERT INTO CatalogCard (id, lang, setId, localId, name) VALUES (?,?,?,?,?)', [`sv01-${n}`, 'it', 'sv01', n, `C${n}`]);
    expect(await binderPage(db, set, 'it')).toMatchObject({ owned: 1, total: 4 });
    expect((await binderPage(db, picks, 'it')).pockets.map((p) => p.cardId)).toEqual(['sv01-001']);
  });
});

describe('pages', () => {
  it('is 9 pockets a page; an empty binder still has one page', () => {
    expect(PAGE_SIZE).toBe(9);
    expect([0, 1, 9, 10, 258].map(pageCount)).toEqual([1, 1, 1, 2, 29]);
    expect([0, 8, 9, 257].map(pageOf)).toEqual([0, 0, 1, 28]);
  });
});
