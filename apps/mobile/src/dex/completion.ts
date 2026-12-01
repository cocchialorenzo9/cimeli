import type { Lang } from '../db/schema';
import type { Db } from '../db/types';

export type SetCompletion = { owned: number; total: number; label: string };
export type CardFilter = 'all' | 'owned' | 'missing';
export type SetCardRow = { id: string; localId: string; name: string; imageUrl: string | null; quantity: number };

/** Row language for a set: the display language if the set exists in it, else the English row (shown with an "EN only" tag). */
async function setRowLang(db: Db, setId: string, lang: Lang): Promise<{ lang: Lang; total: number; enOnly: boolean } | null> {
  const rows = await db.all<{ lang: Lang; cardCountTotal: number }>('SELECT lang, cardCountTotal FROM CatalogSet WHERE id = ?', [setId]);
  const pick = rows.find((r) => r.lang === lang) ?? rows.find((r) => r.lang === 'en') ?? rows[0];
  return pick ? { lang: pick.lang, total: pick.cardCountTotal, enOnly: pick.lang === 'en' && lang !== 'en' } : null;
}

/**
 * Completion ring: a catalogue card counts as owned if any OwnedCopy has its cardId, in any language or variant.
 * Ring = owned / cardCountTotal of the display-language row (en fallback), labelled e.g. "41 / 258".
 */
export async function setCompletion(db: Db, setId: string, lang: Lang): Promise<SetCompletion & { enOnly: boolean }> {
  const row = await setRowLang(db, setId, lang);
  const total = row?.total ?? 0;
  const [{ owned }] = await db.all<{ owned: number }>(
    'SELECT count(DISTINCT c.id) AS owned FROM CatalogCard c JOIN OwnedCopy o ON o.cardId = c.id WHERE c.setId = ?',
    [setId],
  );
  return { owned, total, label: `${owned} / ${total}`, enOnly: row?.enOnly ?? false };
}

/** Cards of a set for the Pagina espansione grid: All / Owned / Missing, optional search by name or number. */
export async function listSetCards(db: Db, setId: string, lang: Lang, filter: CardFilter = 'all', search = ''): Promise<SetCardRow[]> {
  const row = await setRowLang(db, setId, lang);
  if (!row) return [];
  const rows = await db.all<SetCardRow>(
    `SELECT c.id, c.localId, c.name, c.imageUrl, COALESCE(SUM(o.quantity), 0) AS quantity
     FROM CatalogCard c LEFT JOIN OwnedCopy o ON o.cardId = c.id
     WHERE c.setId = ? AND c.lang = ?
     GROUP BY c.id, c.lang ORDER BY CASE WHEN c.localId NOT GLOB '*[^0-9]*' THEN CAST(c.localId AS INTEGER) ELSE 1000000 END, c.localId`,
    [setId, row.lang],
  );
  const q = search.trim().toLowerCase();
  return rows.filter(
    (r) =>
      (filter === 'all' || (filter === 'owned' ? r.quantity > 0 : r.quantity === 0)) &&
      (!q || r.name.toLowerCase().includes(q) || r.localId.toLowerCase().includes(q) || String(Number(r.localId)) === q),
  );
}
