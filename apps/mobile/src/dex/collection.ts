import type { Lang } from '../db/schema';
import type { Db } from '../db/types';

export type CollectionRow = {
  cardId: string;
  /** language of the catalogue row shown (the copy's own language when the catalogue has it) */
  lang: Lang;
  name: string;
  imageUrl: string | null;
  setId: string;
  localId: string;
  /** copies owned, all variants and languages together */
  quantity: number;
  lastAddedAt: number;
};

export type HistoryRow = {
  id: number;
  cardId: string;
  lang: Lang;
  name: string;
  imageUrl: string | null;
  setId: string;
  localId: string;
  language: string | null;
  takenAt: number;
};

type CardRow = { id: string; lang: Lang; setId: string; localId: string; name: string; imageUrl: string | null };

/** Catalogue row for a card, preferring the language the user owns/scanned it in, else English, else any. */
async function cardRows(db: Db, ids: string[]): Promise<Map<string, CardRow[]>> {
  const out = new Map<string, CardRow[]>();
  if (ids.length === 0) return out;
  const rows = await db.all<CardRow>(`SELECT id, lang, setId, localId, name, imageUrl FROM CatalogCard WHERE id IN (${ids.map(() => '?').join(',')})`, ids);
  for (const r of rows) out.set(r.id, [...(out.get(r.id) ?? []), r]);
  return out;
}
const pick = (rows: CardRow[] | undefined, lang: string | null) => rows?.find((r) => r.lang === lang) ?? rows?.find((r) => r.lang === 'en') ?? rows?.[0];

/** Owned cards, newest addition first: one row per card with every copy counted. */
export async function listCollection(db: Db): Promise<CollectionRow[]> {
  const owned = await db.all<{ cardId: string; quantity: number; language: string; lastAddedAt: number }>(
    `SELECT cardId, SUM(quantity) AS quantity, language, MAX(addedAt) AS lastAddedAt FROM OwnedCopy GROUP BY cardId ORDER BY lastAddedAt DESC, MAX(id) DESC`,
  );
  const cards = await cardRows(db, owned.map((o) => o.cardId));
  return owned.flatMap((o) => {
    const c = pick(cards.get(o.cardId), o.language);
    return c ? [{ cardId: o.cardId, lang: c.lang, name: c.name, imageUrl: c.imageUrl, setId: c.setId, localId: c.localId, quantity: o.quantity, lastAddedAt: o.lastAddedAt }] : [];
  });
}

/** Scan history: every card that was added from a scan, newest first. */
export async function listHistory(db: Db): Promise<HistoryRow[]> {
  const scans = await db.all<{ id: number; cardId: string; language: string | null; takenAt: number }>(
    'SELECT id, cardId, language, takenAt FROM ScanEvent WHERE cardId IS NOT NULL AND addedToDex = 1 ORDER BY takenAt DESC, id DESC',
  );
  const cards = await cardRows(db, [...new Set(scans.map((s) => s.cardId))]);
  return scans.flatMap((s) => {
    const c = pick(cards.get(s.cardId), s.language);
    return c ? [{ id: s.id, cardId: s.cardId, lang: c.lang, name: c.name, imageUrl: c.imageUrl, setId: c.setId, localId: c.localId, language: s.language, takenAt: s.takenAt }] : [];
  });
}
