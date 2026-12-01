import type { Lang } from '../db/schema';
import type { Db } from '../db/types';

export type NewCopy = { cardId: string; language: Lang; variant: string; condition?: string | null; photoUri?: string | null };
export type OwnedCopy = { id: number; cardId: string; language: string; variant: string; condition: string | null; quantity: number; addedAt: number; photoUri: string | null };

export type AddResult =
  | { kind: 'added'; copy: OwnedCopy }
  /** the same copy (card + language + variant + condition) is already owned: ask once, then call again with confirmDuplicate */
  | { kind: 'duplicate'; existing: OwnedCopy }
  | { kind: 'incremented'; copy: OwnedCopy };

/** Identity key = cardId + language + variant + condition; a null condition matches only null. */
async function findCopy(db: Db, c: NewCopy): Promise<OwnedCopy | null> {
  const rows = await db.all<OwnedCopy>(
    'SELECT * FROM OwnedCopy WHERE cardId = ? AND language = ? AND variant = ? AND condition IS ?',
    [c.cardId, c.language, c.variant, c.condition ?? null],
  );
  return rows[0] ?? null;
}

const byId = async (db: Db, id: number) => (await db.all<OwnedCopy>('SELECT * FROM OwnedCopy WHERE id = ?', [id]))[0];

export async function addCopy(db: Db, c: NewCopy, opts: { confirmDuplicate?: boolean; now?: number } = {}): Promise<AddResult> {
  return db.transaction(async (tx) => {
    const existing = await findCopy(tx, c);
    if (existing) {
      if (!opts.confirmDuplicate) return { kind: 'duplicate', existing };
      await tx.run('UPDATE OwnedCopy SET quantity = quantity + 1 WHERE id = ?', [existing.id]);
      return { kind: 'incremented', copy: await byId(tx, existing.id) };
    }
    const r = await tx.run(
      'INSERT INTO OwnedCopy (cardId, language, variant, condition, quantity, addedAt, photoUri) VALUES (?,?,?,?,1,?,?)',
      [c.cardId, c.language, c.variant, c.condition ?? null, opts.now ?? Date.now(), c.photoUri ?? null],
    );
    return { kind: 'added', copy: await byId(tx, r.lastInsertRowId) };
  });
}

export async function removeCopy(db: Db, id: number): Promise<void> {
  await db.run('DELETE FROM OwnedCopy WHERE id = ?', [id]);
}

/** Takes one copy off: lowers the quantity, or deletes the row when it was the last one. */
export async function removeOne(db: Db, id: number): Promise<void> {
  await db.transaction(async (tx) => {
    const copy = await byId(tx, id);
    if (!copy) return;
    if (copy.quantity > 1) await tx.run('UPDATE OwnedCopy SET quantity = quantity - 1 WHERE id = ?', [id]);
    else await tx.run('DELETE FROM OwnedCopy WHERE id = ?', [id]);
  });
}

/** Copies of one card, newest first. */
export const copiesOf = (db: Db, cardId: string) =>
  db.all<OwnedCopy>('SELECT * FROM OwnedCopy WHERE cardId = ? ORDER BY addedAt DESC, id DESC', [cardId]);
