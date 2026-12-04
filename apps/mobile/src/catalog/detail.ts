import type { Lang } from '../db/schema';
import type { Db } from '../db/types';
import { listedVariants, type Variant } from '../core/recognition/variants';
import type { FetchJson } from './tcgdex';

export const DETAIL_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export type PriceLine = { trend: number; low: number | null; unit: string; updated: string | null };

export type CardDetail = {
  cardId: string;
  lang: Lang;
  setId: string;
  localId: string;
  name: string;
  imageUrl: string | null;
  illustrator: string | null;
  rarity: string | null;
  /** variants TCGdex lists; empty until the detail has been fetched once */
  variants: Variant[];
  /** Cardmarket trend + low, "all languages"; null = show "no Cardmarket price", never 0 */
  price: PriceLine | null;
  /** when the detail was last fetched; null = never (offline since the card was first seen) */
  fetchedAt: number | null;
};

type Row = { id: string; lang: Lang; setId: string; localId: string; name: string; imageUrl: string | null; illustrator: string | null; rarity: string | null; variantsJson: string | null; pricingJson: string | null; detailFetchedAt: number | null };

/** Cardmarket trend + low from TCGdex pricing JSON. A missing or zero trend is "no price" (never shown as 0). */
export function priceLine(pricingJson: string | null | undefined): PriceLine | null {
  if (!pricingJson) return null;
  try {
    const cm = (JSON.parse(pricingJson) as { cardmarket?: { trend?: number | null; low?: number | null; unit?: string; updated?: string } | null })?.cardmarket;
    if (!cm || typeof cm.trend !== 'number' || !(cm.trend > 0)) return null;
    return { trend: cm.trend, low: typeof cm.low === 'number' && cm.low > 0 ? cm.low : null, unit: cm.unit ?? 'EUR', updated: cm.updated ?? null };
  } catch {
    return null;
  }
}

const toDetail = (r: Row): CardDetail => ({
  cardId: r.id, lang: r.lang, setId: r.setId, localId: r.localId, name: r.name, imageUrl: r.imageUrl,
  illustrator: r.illustrator, rarity: r.rarity, variants: listedVariants(r.variantsJson), price: priceLine(r.pricingJson), fetchedAt: r.detailFetchedAt,
});

/** The card as stored in the local catalogue (works offline). */
export async function readCard(db: Db, cardId: string, lang: Lang): Promise<CardDetail | null> {
  const rows = await db.all<Row>('SELECT * FROM CatalogCard WHERE id = ? AND lang = ?', [cardId, lang]);
  return rows[0] ? toDetail(rows[0]) : null;
}

type RawDetail = { illustrator?: string; rarity?: string; variants?: Record<string, unknown>; pricing?: unknown; dexId?: unknown };

const hasDexRow = async (db: Db, cardId: string, lang: Lang) =>
  (await db.all('SELECT 1 FROM CatalogCardDex WHERE cardId = ? AND lang = ? LIMIT 1', [cardId, lang])).length > 0;

/** The one writer of fetched details: the card's columns and its dex rows (one per Pokémon, or the 0 marker for none). */
export async function saveDetail(db: Db, cardId: string, lang: Lang, d: RawDetail, at: number): Promise<void> {
  const dex = Array.isArray(d.dexId) ? d.dexId.filter((n): n is number => Number.isInteger(n) && n > 0) : [];
  // No transaction: the backfill runs three of these at once on one connection, and transactions cannot nest. The order makes a
  // crash safe instead: detailFetchedAt is written last, so a half-written card still reads as stale and is fetched again.
  await db.run('DELETE FROM CatalogCardDex WHERE cardId = ? AND lang = ?', [cardId, lang]);
  await db.runMany('INSERT INTO CatalogCardDex (cardId, lang, dexId) VALUES (?,?,?)', (dex.length ? dex : [0]).map((n) => [cardId, lang, n]));
  await db.run(
    'UPDATE CatalogCard SET illustrator = ?, rarity = ?, variantsJson = ?, pricingJson = ?, detailFetchedAt = ? WHERE id = ? AND lang = ?',
    [d.illustrator ?? null, d.rarity ?? null, d.variants ? JSON.stringify(d.variants) : null, d.pricing ? JSON.stringify(d.pricing) : null, at, cardId, lang],
  );
}

/**
 * Full card details (illustrator, rarity, variants, pricing). Fetched when a card is first opened or identified,
 * then refreshed at most daily. Never throws: offline or a bad reply returns what the catalogue already has.
 */
export async function getCardDetail(
  db: Db,
  cardId: string,
  lang: Lang,
  fetchJson: FetchJson,
  opts: { now?: () => number; maxAgeMs?: number } = {},
): Promise<CardDetail | null> {
  const now = opts.now ?? Date.now;
  const cached = await readCard(db, cardId, lang);
  if (!cached) return null;
  // "no dex row" counts as stale: a card fetched before dex ids were stored still needs them
  if (cached.fetchedAt != null && now() - cached.fetchedAt < (opts.maxAgeMs ?? DETAIL_MAX_AGE_MS) && (await hasDexRow(db, cardId, lang))) return cached;
  try {
    const d = (await fetchJson(`/${lang}/cards/${encodeURIComponent(cardId)}`)) as RawDetail;
    if (!d || typeof d !== 'object') return cached;
    await saveDetail(db, cardId, lang, d, now());
    return (await readCard(db, cardId, lang)) ?? cached;
  } catch {
    return cached;
  }
}

export const BACKFILL_CONCURRENCY = 3;

/**
 * Fetches details for every owned card that lacks them (never fetched, or no dex row), three at a time, so the Cards filters
 * (Pokémon, artist) cover the whole collection. Resumable: a card that fails (offline) stays stale and is retried next run.
 * Never throws.
 */
export async function backfillOwnedDetails(
  db: Db,
  fetchJson: FetchJson,
  opts: { onProgress?: (done: number, total: number) => void; signal?: { aborted: boolean }; concurrency?: number } = {},
): Promise<{ done: number; failed: number }> {
  const owned = await db.all<{ cardId: string; language: string }>('SELECT cardId, language FROM OwnedCopy GROUP BY cardId ORDER BY MAX(addedAt) DESC');
  if (owned.length === 0) return { done: 0, failed: 0 };
  const rows = await db.all<{ id: string; lang: Lang; fetched: number | null; dex: number }>(
    `SELECT c.id, c.lang, c.detailFetchedAt AS fetched,
       (SELECT count(*) FROM CatalogCardDex d WHERE d.cardId = c.id AND d.lang = c.lang) AS dex
     FROM CatalogCard c WHERE c.id IN (${owned.map(() => '?').join(',')})`,
    owned.map((o) => o.cardId),
  );
  // the row in the language the user owns the card in, else English, else any
  const todo = owned.flatMap((o) => {
    const mine = rows.filter((r) => r.id === o.cardId);
    const r = mine.find((x) => x.lang === o.language) ?? mine.find((x) => x.lang === 'en') ?? mine[0];
    return r && (r.fetched == null || r.dex === 0) ? [r] : [];
  });
  let done = 0;
  let failed = 0;
  opts.onProgress?.(0, todo.length);
  let next = 0;
  const worker = async () => {
    while (next < todo.length && !opts.signal?.aborted) {
      const r = todo[next++];
      const d = await getCardDetail(db, r.id, r.lang, fetchJson);
      const ok = d?.fetchedAt != null && (await hasDexRow(db, r.id, r.lang));
      if (ok) done++; else failed++;
      opts.onProgress?.(done, todo.length);
    }
  };
  await Promise.all(Array.from({ length: opts.concurrency ?? BACKFILL_CONCURRENCY }, worker));
  return { done, failed };
}
