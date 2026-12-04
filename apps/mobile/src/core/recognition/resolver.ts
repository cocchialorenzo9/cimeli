import type { Lang } from '../../db/schema';
import type { Db } from '../../db/types';
import { listedVariants, prefillVariant, type Variant } from './variants';

/** What the OCR read from the printed code line ("SVI IT 001/198"). */
export type Reading = { setCode: string | null; lang: string | null; number: string; total: string | null; finish?: string | null };

export type Match = {
  cardId: string;
  setId: string;
  localId: string;
  name: string;
  imageUrl: string | null;
  /** language of the catalogue row shown */
  displayLang: Lang;
  /** shown from the English row because no row exists in the card's language: the UI adds an "EN only" tag */
  enOnly: boolean;
  /** language to store on the owned copy */
  language: Lang;
  variant: Variant;
};

export type Identification =
  | { kind: 'accepted'; match: Match }
  | { kind: 'candidates'; matches: Match[] }
  | { kind: 'none' };

const PRINTED: Record<string, Lang> = { JA: 'ja', JP: 'ja', IT: 'it', EN: 'en' };
export const MAX_CANDIDATES = 5;

/** Row language for a card: the printed language if it exists, else the preferred one, else English, else any. */
export function chooseLang(available: Lang[], printed: Lang | null, preferred: Lang = 'it'): { lang: Lang; enOnly: boolean } {
  const lang = (printed && available.includes(printed) && printed) || (available.includes(preferred) && preferred) || (available.includes('en') && 'en') || available[0];
  return { lang, enOnly: lang === 'en' && preferred !== 'en' && !available.includes(preferred) };
}

type SetRow = { id: string };
type CardRow = { id: string; lang: Lang; setId: string; localId: string; name: string; imageUrl: string | null; variantsJson: string | null };

/**
 * Printed code -> catalogue card, using only the local catalogue (works offline).
 * One card -> accepted (no tap needed beyond Add); several -> up to 5 candidates to choose from; none -> manual search.
 */
export async function identify(db: Db, reading: Reading, opts: { preferredLang?: Lang } = {}): Promise<Identification> {
  const preferred = opts.preferredLang ?? 'it';
  const n = Number(reading.number);
  if (!Number.isInteger(n) || n < 1) return { kind: 'none' };

  const sets = reading.setCode
    ? await db.all<SetRow>('SELECT DISTINCT id FROM CatalogSet WHERE upper(id) = upper(?) OR upper(abbreviation) = upper(?)', [reading.setCode, reading.setCode])
    : reading.total
      ? await db.all<SetRow>('SELECT DISTINCT id FROM CatalogSet WHERE cardCountOfficial = ?', [Number(reading.total)])
      : [];
  if (sets.length === 0) return { kind: 'none' };

  const marks = sets.map(() => '?').join(',');
  const rows = await db.all<CardRow>(
    `SELECT id, lang, setId, localId, name, imageUrl, variantsJson FROM CatalogCard
     WHERE setId IN (${marks}) AND CAST(localId AS INTEGER) = ? AND localId NOT GLOB '*[^0-9]*'`,
    [...sets.map((s) => s.id), n],
  );

  const byCard = new Map<string, CardRow[]>();
  for (const r of rows) byCard.set(r.id, [...(byCard.get(r.id) ?? []), r]);

  const printed = reading.lang ? (PRINTED[reading.lang.toUpperCase()] ?? null) : null;
  const matches: Match[] = [...byCard.values()].map((langRows) => {
    const { lang, enOnly } = chooseLang(langRows.map((r) => r.lang), printed, preferred);
    const row = langRows.find((r) => r.lang === lang)!;
    return {
      cardId: row.id, setId: row.setId, localId: row.localId, name: row.name, imageUrl: row.imageUrl,
      displayLang: lang, enOnly, language: printed ?? lang,
      variant: prefillVariant(listedVariants(row.variantsJson), reading.finish),
    };
  });

  if (matches.length === 0) return { kind: 'none' };
  if (matches.length === 1) return { kind: 'accepted', match: matches[0] };
  return { kind: 'candidates', matches: matches.sort((a, b) => a.cardId.localeCompare(b.cardId)).slice(0, MAX_CANDIDATES) };
}
