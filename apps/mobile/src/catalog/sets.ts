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

/** Set name in the given language, else English, else any (null if the set is unknown). */
export async function getSetName(db: Db, setId: string, lang: Lang): Promise<string | null> {
  const rows = await db.all<{ lang: string; name: string }>('SELECT lang, name FROM CatalogSet WHERE id = ?', [setId]);
  return (rows.find((r) => r.lang === lang) ?? rows.find((r) => r.lang === 'en') ?? rows[0])?.name ?? null;
}

export type CardHit = { id: string; lang: Lang; setId: string; localId: string; name: string; imageUrl: string | null };

/** Manual search: card name contains the text, or the local number equals it ("31" finds 031). Max 30 hits, newest sets first. */
export async function searchCards(db: Db, query: string, limit = 30, langs?: readonly Lang[]): Promise<CardHit[]> {
  const q = query.trim();
  if (q.length < 2 && !/^\d+$/.test(q)) return [];
  if (langs && langs.length === 0) return [];
  const like = `%${q.replace(/[\\%_]/g, (c) => '\\' + c)}%`;
  const asNumber = /^\d+$/.test(q) ? String(Number(q)) : null;
  const inLangs = langs ? `AND lang IN (${langs.map(() => '?').join(',')})` : '';
  return db.all<CardHit>(
    `SELECT id, lang, setId, localId, name, imageUrl FROM CatalogCard
     WHERE (name LIKE ? ESCAPE '\\' OR (? IS NOT NULL AND localId NOT GLOB '*[^0-9]*' AND CAST(localId AS INTEGER) = CAST(? AS INTEGER))) ${inLangs}
     ORDER BY rowid DESC LIMIT ?`,
    [like, asNumber, asNumber, ...(langs ?? []), limit],
  );
}

export type SetSectionKind = 'favourites' | 'started' | 'all';
export type SetSection = { kind: SetSectionKind; sets: SetListItem[] };

/**
 * Splits the Sets tab into Favourites (starred), Started (own at least one card) and All.
 * A set appears once, in the first section that takes it. Series and text filters apply to every section;
 * the text matches the set name or code, ignoring case.
 */
export function sectionSets(sets: SetListItem[], favs: ReadonlySet<string>, opts: { serie?: string | null; query?: string } = {}): SetSection[] {
  const q = (opts.query ?? '').trim().toLowerCase();
  const shown = sets.filter((s) => (!opts.serie || s.serie === opts.serie) && (!q || s.name.toLowerCase().includes(q) || s.id.toLowerCase().includes(q)));
  const isFav = (s: SetListItem) => favs.has(`${s.lang}:${s.id}`);
  const sections: SetSection[] = [
    { kind: 'favourites', sets: shown.filter(isFav) },
    { kind: 'started', sets: shown.filter((s) => !isFav(s) && s.owned > 0) },
    { kind: 'all', sets: shown.filter((s) => !isFav(s) && s.owned === 0) },
  ];
  return sections.filter((x) => x.sets.length > 0);
}
