import type { Lang } from '../db/schema';
import type { Db, SqlValue } from '../db/types';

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

/**
 * Chip filters of the Cards tab. AND between kinds, OR within a kind. Set, language and variant look at every copy of the card;
 * Pokémon and artist need the card's details (`CatalogCardDex`, `illustrator`), which the backfill fetches for owned cards.
 */
export type CollectionRule = {
  /** national dex numbers */
  pokemon?: number[];
  /** artist names, already trimmed and lower-cased (see `artistKey`) */
  artists?: string[];
  setIds?: string[];
  languages?: string[];
  variants?: string[];
};

/** One artist is one value: TCGdex gives free text, so trim and case-fold. */
export const artistKey = (name: string) => name.trim().toLowerCase();

export const ruleIsEmpty = (r: CollectionRule) => !(r.pokemon?.length || r.artists?.length || r.setIds?.length || r.languages?.length || r.variants?.length);

const marks = (xs: readonly unknown[]) => xs.map(() => '?').join(',');

/** Owned cards matching the rule (an empty rule = everything), newest addition first: one row per card with every copy counted. */
export async function queryCollection(db: Db, rule: CollectionRule = {}): Promise<CollectionRow[]> {
  const where: string[] = [];
  const params: SqlValue[] = [];
  if (rule.pokemon?.length) { where.push(`EXISTS (SELECT 1 FROM CatalogCardDex d WHERE d.cardId = o.cardId AND d.dexId IN (${marks(rule.pokemon)}))`); params.push(...rule.pokemon); }
  if (rule.artists?.length) { where.push(`EXISTS (SELECT 1 FROM CatalogCard c WHERE c.id = o.cardId AND lower(trim(c.illustrator)) IN (${marks(rule.artists)}))`); params.push(...rule.artists); }
  if (rule.setIds?.length) { where.push(`EXISTS (SELECT 1 FROM CatalogCard c WHERE c.id = o.cardId AND c.setId IN (${marks(rule.setIds)}))`); params.push(...rule.setIds); }
  if (rule.languages?.length) { where.push(`EXISTS (SELECT 1 FROM OwnedCopy x WHERE x.cardId = o.cardId AND x.language IN (${marks(rule.languages)}))`); params.push(...rule.languages); }
  if (rule.variants?.length) { where.push(`EXISTS (SELECT 1 FROM OwnedCopy x WHERE x.cardId = o.cardId AND x.variant IN (${marks(rule.variants)}))`); params.push(...rule.variants); }
  const owned = await db.all<{ cardId: string; quantity: number; language: string; lastAddedAt: number }>(
    `SELECT o.cardId, SUM(o.quantity) AS quantity, o.language, MAX(o.addedAt) AS lastAddedAt FROM OwnedCopy o
     ${where.length ? `WHERE ${where.join(' AND ')}` : ''} GROUP BY o.cardId ORDER BY lastAddedAt DESC, MAX(o.id) DESC`,
    params,
  );
  const cards = await cardRows(db, owned.map((o) => o.cardId));
  return owned.flatMap((o) => {
    const c = pick(cards.get(o.cardId), o.language);
    return c ? [{ cardId: o.cardId, lang: c.lang, name: c.name, imageUrl: c.imageUrl, setId: c.setId, localId: c.localId, quantity: o.quantity, lastAddedAt: o.lastAddedAt }] : [];
  });
}

export type FilterOption<V> = { value: V; label: string; count: number };
export type FilterOptions = {
  pokemon: { dexId: number; label: string; count: number }[];
  artists: FilterOption<string>[];
  sets: { id: string; label: string; count: number }[];
  languages: { value: string; count: number }[];
  variants: { value: string; count: number }[];
};

/** Values for the pickers, counted over owned cards, most owned first. Pokémon names come from owned single-Pokémon cards (D5). */
export async function filterOptions(db: Db, uiLang: string): Promise<FilterOptions> {
  const [dex, artists, sets, languages, variants, names] = await Promise.all([
    db.all<{ dexId: number; count: number }>(
      'SELECT d.dexId, count(DISTINCT d.cardId) AS count FROM CatalogCardDex d WHERE d.dexId > 0 AND d.cardId IN (SELECT cardId FROM OwnedCopy) GROUP BY d.dexId ORDER BY count DESC, d.dexId',
    ),
    db.all<{ key: string; label: string; count: number }>(
      `SELECT lower(trim(c.illustrator)) AS key, min(trim(c.illustrator)) AS label, count(DISTINCT c.id) AS count
       FROM CatalogCard c WHERE c.illustrator IS NOT NULL AND trim(c.illustrator) <> '' AND c.id IN (SELECT cardId FROM OwnedCopy)
       GROUP BY key ORDER BY count DESC, key`,
    ),
    db.all<{ id: string; count: number }>('SELECT setId AS id, count(DISTINCT id) AS count FROM CatalogCard WHERE id IN (SELECT cardId FROM OwnedCopy) GROUP BY setId ORDER BY count DESC, setId'),
    db.all<{ value: string; count: number }>('SELECT language AS value, count(DISTINCT cardId) AS count FROM OwnedCopy GROUP BY language ORDER BY count DESC, value'),
    db.all<{ value: string; count: number }>('SELECT variant AS value, count(DISTINCT cardId) AS count FROM OwnedCopy GROUP BY variant ORDER BY count DESC, value'),
    // owned cards with exactly one Pokémon: their name is that Pokémon's name
    db.all<{ dexId: number; lang: string; name: string }>(
      `SELECT d.dexId, c.lang, c.name FROM CatalogCardDex d JOIN CatalogCard c ON c.id = d.cardId AND c.lang = d.lang
       WHERE d.dexId > 0 AND d.cardId IN (SELECT cardId FROM OwnedCopy)
         AND (SELECT count(*) FROM CatalogCardDex e WHERE e.cardId = d.cardId AND e.lang = d.lang AND e.dexId > 0) = 1`,
    ),
  ]);
  const nameOf = (dexId: number) => {
    const mine = names.filter((n) => n.dexId === dexId);
    return (mine.find((n) => n.lang === uiLang) ?? mine.find((n) => n.lang === 'en') ?? mine[0])?.name ?? `#${dexId}`;
  };
  const setNames = await db.all<{ id: string; lang: string; name: string }>('SELECT id, lang, name FROM CatalogSet');
  const setLabel = (id: string) => {
    const mine = setNames.filter((s) => s.id === id);
    return (mine.find((s) => s.lang === uiLang) ?? mine.find((s) => s.lang === 'en') ?? mine[0])?.name ?? id;
  };
  return {
    pokemon: dex.map((d) => ({ dexId: d.dexId, label: nameOf(d.dexId), count: d.count })),
    artists: artists.map((a) => ({ value: a.key, label: a.label, count: a.count })),
    sets: sets.map((s) => ({ id: s.id, label: setLabel(s.id), count: s.count })),
    languages,
    variants,
  };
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
