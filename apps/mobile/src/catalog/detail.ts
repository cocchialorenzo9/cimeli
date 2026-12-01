import type { Lang } from '../db/schema';
import type { Db } from '../db/types';
import { listedVariants, type Variant } from '../recognition/variants';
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
  if (cached.fetchedAt != null && now() - cached.fetchedAt < (opts.maxAgeMs ?? DETAIL_MAX_AGE_MS)) return cached;
  try {
    const d = (await fetchJson(`/${lang}/cards/${encodeURIComponent(cardId)}`)) as {
      illustrator?: string; rarity?: string; variants?: Record<string, unknown>; pricing?: unknown;
    };
    if (!d || typeof d !== 'object') return cached;
    await db.run(
      'UPDATE CatalogCard SET illustrator = ?, rarity = ?, variantsJson = ?, pricingJson = ?, detailFetchedAt = ? WHERE id = ? AND lang = ?',
      [d.illustrator ?? null, d.rarity ?? null, d.variants ? JSON.stringify(d.variants) : null, d.pricing ? JSON.stringify(d.pricing) : null, now(), cardId, lang],
    );
    return (await readCard(db, cardId, lang)) ?? cached;
  } catch {
    return cached;
  }
}
