import type { Lang } from '../db/schema';
import type { Db } from '../db/types';
import { listSets } from '../catalog/sets';
import { listSetCards, setCompletion } from './completion';

/**
 * Slot binders. A binder is a target list shown in pages of 9 pockets: owned cards fill pockets, missing ones show as ghosts.
 * - kind 'set': one row (setId + lang); its pockets are read from the catalogue on open, never copied, so a catalogue re-sync
 *   cannot leave it stale. A set id is per language, so both are stored.
 * - kind 'picks': hand-picked cards in BinderSlot, positions dense from 0.
 * A pocket is filled by ANY OwnedCopy with that cardId (any language or variant), the same rule as the Sets ring.
 * There is no PRAGMA foreign_keys: slots are deleted by hand together with their binder, in one transaction.
 */

export const PAGE_SIZE = 9;
/** An empty binder still shows one (empty) page. */
export const pageCount = (pockets: number) => Math.max(1, Math.ceil(pockets / PAGE_SIZE));
export const pageOf = (index: number) => Math.floor(index / PAGE_SIZE);

export type BinderKind = 'set' | 'picks';
export type Binder = { id: number; name: string; kind: BinderKind; setId: string | null; lang: Lang | null; createdAt: number };
export type Pocket = { cardId: string; /** catalogue row language, for opening the card page */ lang: Lang; localId: string; name: string; imageUrl: string | null; quantity: number; owned: boolean };
export type BinderPage = {
  binder: Binder;
  /** 'setMissing': a set binder whose set is no longer in the catalogue (the binder itself stays) */
  status: 'ok' | 'setMissing';
  pockets: Pocket[];
  /** pockets that are filled, and pockets rendered: the one number pair shown everywhere */
  owned: number;
  total: number;
  /** the set has no row in the binder's language, so English rows are shown */
  enOnly: boolean;
};
export type BinderSummary = { binder: Binder; owned: number; total: number };

export class BinderNameError extends Error {
  constructor(public reason: 'empty' | 'duplicate') { super(`binder name ${reason}`); }
}

async function checkName(db: Db, raw: string, exceptId?: number): Promise<string> {
  const name = raw.trim();
  if (!name) throw new BinderNameError('empty');
  const clash = await db.all<{ id: number }>('SELECT id FROM Binder WHERE lower(name) = lower(?) AND id IS NOT ?', [name, exceptId ?? null]);
  if (clash.length > 0) throw new BinderNameError('duplicate');
  return name;
}

export async function createSetBinder(db: Db, input: { name: string; setId: string; lang: Lang }, now = Date.now()): Promise<number> {
  const name = await checkName(db, input.name);
  const r = await db.run("INSERT INTO Binder (name, kind, setId, lang, createdAt) VALUES (?, 'set', ?, ?, ?)", [name, input.setId, input.lang, now]);
  return r.lastInsertRowId;
}

export async function createPicksBinder(db: Db, rawName: string, now = Date.now()): Promise<number> {
  const name = await checkName(db, rawName);
  const r = await db.run("INSERT INTO Binder (name, kind, setId, lang, createdAt) VALUES (?, 'picks', NULL, NULL, ?)", [name, now]);
  return r.lastInsertRowId;
}

export async function renameBinder(db: Db, id: number, rawName: string): Promise<void> {
  const name = await checkName(db, rawName, id);
  await db.run('UPDATE Binder SET name = ? WHERE id = ?', [name, id]);
}

export async function deleteBinder(db: Db, id: number): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.run('DELETE FROM BinderSlot WHERE binderId = ?', [id]);
    await tx.run('DELETE FROM Binder WHERE id = ?', [id]);
  });
}

export async function getBinder(db: Db, id: number): Promise<Binder | null> {
  return (await db.all<Binder>('SELECT * FROM Binder WHERE id = ?', [id]))[0] ?? null;
}

export async function addPick(db: Db, binderId: number, cardId: string): Promise<'added' | 'duplicate'> {
  return db.transaction(async (tx) => {
    if ((await tx.all('SELECT 1 FROM BinderSlot WHERE binderId = ? AND cardId = ?', [binderId, cardId])).length > 0) return 'duplicate';
    const [{ n }] = await tx.all<{ n: number }>('SELECT count(*) AS n FROM BinderSlot WHERE binderId = ?', [binderId]);
    await tx.run('INSERT INTO BinderSlot (binderId, position, cardId) VALUES (?,?,?)', [binderId, n, cardId]);
    return 'added';
  });
}

const picksOf = (db: Db, binderId: number) => db.all<{ cardId: string }>('SELECT cardId FROM BinderSlot WHERE binderId = ? ORDER BY position', [binderId]);

/** Rewrites positions 0..n-1 in the given order. Two passes (offset first) so the UNIQUE position never clashes mid-way. */
async function renumber(tx: Db, binderId: number, ordered: string[]) {
  await tx.run('UPDATE BinderSlot SET position = position + 1000000 WHERE binderId = ?', [binderId]);
  for (let i = 0; i < ordered.length; i++) await tx.run('UPDATE BinderSlot SET position = ? WHERE binderId = ? AND cardId = ?', [i, binderId, ordered[i]]);
}

export async function removePick(db: Db, binderId: number, cardId: string): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.run('DELETE FROM BinderSlot WHERE binderId = ? AND cardId = ?', [binderId, cardId]);
    await renumber(tx, binderId, (await picksOf(tx, binderId)).map((p) => p.cardId));
  });
}

/** New order for the picks; ids that are not picks are ignored and picks left out keep their relative order at the end. */
export async function reorderPicks(db: Db, binderId: number, order: string[]): Promise<void> {
  await db.transaction(async (tx) => {
    const current = (await picksOf(tx, binderId)).map((p) => p.cardId);
    const known = new Set(current);
    const seen = new Set<string>();
    const head = order.filter((c) => known.has(c) && !seen.has(c) && seen.add(c));
    await renumber(tx, binderId, [...head, ...current.filter((c) => !seen.has(c))]);
  });
}

type CardRow = { id: string; lang: Lang; localId: string; name: string; imageUrl: string | null };

async function pocketsOf(db: Db, b: Binder, uiLang: Lang): Promise<{ status: 'ok' | 'setMissing'; pockets: Pocket[]; enOnly: boolean }> {
  if (b.kind === 'set') {
    const lang = b.lang ?? uiLang;
    const rows = await listSetCards(db, b.setId ?? '', lang);
    if (rows.length === 0 && (await db.all('SELECT 1 FROM CatalogSet WHERE id = ?', [b.setId])).length === 0) return { status: 'setMissing', pockets: [], enOnly: false };
    const { enOnly } = await setCompletion(db, b.setId ?? '', lang);
    // the language of the rows actually shown: the binder's, else English, else whatever the set has (same order as setRowLang)
    const have = (await db.all<{ lang: Lang }>('SELECT lang FROM CatalogSet WHERE id = ?', [b.setId])).map((r) => r.lang);
    const shownLang = have.includes(lang) ? lang : have.includes('en') ? ('en' as Lang) : (have[0] ?? lang);
    return { status: 'ok', pockets: rows.map((r) => ({ cardId: r.id, lang: shownLang, localId: r.localId, name: r.name, imageUrl: r.imageUrl, quantity: r.quantity, owned: r.quantity > 0 })), enOnly };
  }
  const picks = (await picksOf(db, b.id)).map((p) => p.cardId);
  if (picks.length === 0) return { status: 'ok', pockets: [], enOnly: false };
  const marks = picks.map(() => '?').join(',');
  const [cards, owned] = await Promise.all([
    db.all<CardRow>(`SELECT id, lang, localId, name, imageUrl FROM CatalogCard WHERE id IN (${marks})`, picks),
    db.all<{ cardId: string; quantity: number }>(`SELECT cardId, SUM(quantity) AS quantity FROM OwnedCopy WHERE cardId IN (${marks}) GROUP BY cardId`, picks),
  ]);
  const qty = new Map(owned.map((o) => [o.cardId, o.quantity]));
  const pockets = picks.flatMap((id): Pocket[] => {
    const rows = cards.filter((c) => c.id === id);
    const c = rows.find((r) => r.lang === uiLang) ?? rows.find((r) => r.lang === 'en') ?? rows[0];
    if (!c) return []; // the catalogue no longer has this card (re-sync): skipped, not shown broken
    const quantity = qty.get(id) ?? 0;
    return [{ cardId: id, lang: c.lang, localId: c.localId, name: c.name, imageUrl: c.imageUrl, quantity, owned: quantity > 0 }];
  });
  return { status: 'ok', pockets, enOnly: false };
}

export async function binderPage(db: Db, id: number, uiLang: Lang): Promise<BinderPage> {
  const binder = await getBinder(db, id);
  if (!binder) throw new Error(`no binder ${id}`);
  const { status, pockets, enOnly } = await pocketsOf(db, binder, uiLang);
  return { binder, status, pockets, owned: pockets.filter((p) => p.owned).length, total: pockets.length, enOnly };
}

/** Every binder, oldest first, with its progress. */
export async function listBinders(db: Db, uiLang: Lang): Promise<BinderSummary[]> {
  const binders = await db.all<Binder>('SELECT * FROM Binder ORDER BY createdAt, id');
  return Promise.all(binders.map(async (binder) => {
    const { pockets } = await pocketsOf(db, binder, uiLang);
    return { binder, owned: pockets.filter((p) => p.owned).length, total: pockets.length };
  }));
}

/** Binders a card belongs to: the set binder of its set and language, and every picked binder that holds it. */
export async function bindersJoining(db: Db, cardId: string): Promise<Binder[]> {
  return db.all<Binder>(
    `SELECT b.* FROM Binder b WHERE
       (b.kind = 'set' AND EXISTS (SELECT 1 FROM CatalogCard c WHERE c.id = ? AND c.setId = b.setId AND (c.lang = b.lang
         OR (c.lang = 'en' AND NOT EXISTS (SELECT 1 FROM CatalogSet s WHERE s.id = b.setId AND s.lang = b.lang))))) -- same en fallback as the pockets
       OR (b.kind = 'picks' AND EXISTS (SELECT 1 FROM BinderSlot s WHERE s.binderId = b.id AND s.cardId = ?))
     ORDER BY b.createdAt, b.id`,
    [cardId, cardId],
  );
}

export type SetSuggestion = { setId: string; lang: Lang; name: string; owned: number; total: number };

/** Sets the user has started (owns at least one card of) and has no binder for yet, most owned first. */
export async function suggestSetBinders(db: Db, lang: Lang, limit = 3): Promise<SetSuggestion[]> {
  const [sets, taken] = await Promise.all([listSets(db, lang), db.all<{ setId: string; lang: string }>("SELECT setId, lang FROM Binder WHERE kind = 'set'")]);
  const has = new Set(taken.map((t) => `${t.lang}:${t.setId}`));
  return sets
    .filter((s) => s.owned > 0 && !has.has(`${s.lang}:${s.id}`))
    .sort((a, b) => b.owned - a.owned)
    .slice(0, limit)
    .map((s) => ({ setId: s.id, lang: s.lang, name: s.name, owned: s.owned, total: s.total }));
}
