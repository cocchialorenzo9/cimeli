import type { Lang } from '../db/schema';
import type { Db } from '../db/types';

export type SetListItem = {
  id: string;
  lang: Lang;
  name: string;
  logoUrl: string | null;
  serie: string | null;
  owned: number;
  total: number;
  /** shown from the English row because the set has no row in the chosen language */
  enOnly: boolean;
};
export type SerieChip = { id: string; name: string };

type Row = Omit<SetListItem, 'enOnly'>;

const SELECT = `SELECT s.id, s.lang, s.name, s.logoUrl, s.serie, s.cardCountTotal AS total,
  (SELECT count(DISTINCT c.id) FROM CatalogCard c JOIN OwnedCopy o ON o.cardId = c.id WHERE c.setId = s.id) AS owned
  FROM CatalogSet s WHERE s.lang = ?`;

/**
 * Sets for the grid, newest first (the catalogue lists them oldest to newest and keeps that order).
 * Italian also lists English-only sets, tagged. Ring = distinct owned cards of the set / cardCountTotal.
 */
export async function listSets(db: Db, lang: Lang): Promise<SetListItem[]> {
  const own = (await db.all<Row>(`${SELECT} ORDER BY s.rowid DESC`, [lang])).map((r) => ({ ...r, enOnly: false }));
  if (lang !== 'it') return own;
  const fallback = await db.all<Row>(`${SELECT} AND NOT EXISTS (SELECT 1 FROM CatalogSet x WHERE x.id = s.id AND x.lang = 'it') ORDER BY s.rowid DESC`, ['en']);
  return [...own, ...fallback.map((r) => ({ ...r, enOnly: true }))];
}

/** Series chips for the sets shown, newest series first; the name comes from the chosen language, else English. */
export async function listSeriesChips(db: Db, lang: Lang, sets: SetListItem[]): Promise<SerieChip[]> {
  const used = new Set(sets.map((s) => s.serie).filter((s): s is string => !!s));
  if (used.size === 0) return [];
  const rows = await db.all<{ id: string; lang: string; name: string; position: number }>(
    'SELECT id, lang, name, position FROM CatalogSerie WHERE lang IN (?, ?) ORDER BY position DESC',
    [lang, 'en'],
  );
  const chips = new Map<string, SerieChip & { position: number }>();
  for (const r of rows.filter((r) => r.lang === lang).concat(rows.filter((r) => r.lang === 'en')))
    if (used.has(r.id) && !chips.has(r.id)) chips.set(r.id, { id: r.id, name: r.name, position: r.position });
  return [...chips.values()].sort((a, b) => b.position - a.position).map(({ id, name }) => ({ id, name }));
}
