import { LANGS, type Lang } from '../db/schema';
import type { Db, SqlValue } from '../db/types';
import { parseCardId } from './cardId';
import type { CardSummary, FetchJson, SerieDetail, SerieSummary, SetDetail, SetSummary } from './tcgdex';

export type SyncResult = { sets: number; cards: number; skippedCards: number };

const asArray = <T>(v: unknown, what: string): T[] => {
  if (!Array.isArray(v)) throw new Error(`Unexpected response for ${what}`);
  return v as T[];
};

/** TCG Pocket is digital-only; the catalogue is physical printings (eng review D4 correction). */
async function pocketSetIds(fetchJson: FetchJson): Promise<Set<string>> {
  const serie = (await fetchJson('/en/series/tcgp')) as { sets?: { id: string }[] };
  return new Set(asArray<{ id: string }>(serie?.sets, '/en/series/tcgp').map((s) => s.id));
}

/**
 * Series ("SV", "Sword & Shield") and which set belongs to which. Set summaries carry no series, so the
 * chips on the Sets screen need this. Best effort: any failure just means no series chips for that language.
 */
async function fetchSeries(fetchJson: FetchJson, lang: Lang): Promise<{ series: SerieSummary[]; serieOf: Map<string, string> }> {
  const serieOf = new Map<string, string>();
  try {
    const series = asArray<SerieSummary>(await fetchJson(`/${lang}/series`), `/${lang}/series`).filter((s) => s.id !== 'tcgp');
    await Promise.all(
      series.map(async (s) => {
        try {
          const d = (await fetchJson(`/${lang}/series/${encodeURIComponent(s.id)}`)) as SerieDetail;
          for (const set of d.sets ?? []) serieOf.set(set.id, s.id);
        } catch { /* this series gets no chip membership */ }
      }),
    );
    return { series, serieOf };
  } catch {
    return { series: [], serieOf };
  }
}

/**
 * Bulk catalogue sync: every network request happens first; only if all succeed is the
 * catalogue replaced, in a single transaction. A failure at any point leaves the
 * previous catalogue untouched (never a half catalogue).
 */
export async function syncCatalog(
  db: Db,
  fetchJson: FetchJson,
  opts: { langs?: readonly Lang[]; now?: () => number } = {},
): Promise<SyncResult> {
  const langs = opts.langs ?? LANGS;
  const now = opts.now ?? Date.now;

  const [pocket, perLang] = await Promise.all([
    pocketSetIds(fetchJson),
    Promise.all(
      langs.map(async (lang) => {
        const [sets, cards, serie] = await Promise.all([fetchJson(`/${lang}/sets`), fetchJson(`/${lang}/cards`), fetchSeries(fetchJson, lang)]);
        return { lang, sets: asArray<SetSummary>(sets, `/${lang}/sets`), cards: asArray<CardSummary>(cards, `/${lang}/cards`), ...serie };
      }),
    ),
  ]);

  const setRows: SqlValue[][] = [];
  const cardRows: SqlValue[][] = [];
  const serieRows: SqlValue[][] = [];
  let skippedCards = 0;
  for (const { lang, sets, cards, series, serieOf } of perLang) {
    series.forEach((s, i) => serieRows.push([s.id, lang, s.name, i]));
    const kept = sets.filter((s) => !pocket.has(s.id) && s.serie?.id !== 'tcgp');
    const ids = new Set(kept.map((s) => s.id));
    for (const s of kept)
      setRows.push([s.id, lang, s.name, null, s.serie?.id ?? serieOf.get(s.id) ?? null, null, s.cardCount.official, s.cardCount.total, s.logo ?? null]);
    for (const c of cards) {
      const p = parseCardId(c.id, ids);
      if (!p) { skippedCards++; continue; }
      cardRows.push([c.id, lang, p.setId, p.localId, c.name ?? '', c.image ?? null]);
    }
  }

  await db.transaction(async (tx) => {
    await tx.exec('DELETE FROM CatalogCard; DELETE FROM CatalogSet; DELETE FROM CatalogSerie;');
    await tx.runMany(
      'INSERT INTO CatalogSet (id, lang, name, abbreviation, serie, releaseDate, cardCountOfficial, cardCountTotal, logoUrl) VALUES (?,?,?,?,?,?,?,?,?)',
      setRows,
    );
    await tx.runMany('INSERT INTO CatalogSerie (id, lang, name, position) VALUES (?,?,?,?)', serieRows);
    await tx.runMany('INSERT INTO CatalogCard (id, lang, setId, localId, name, imageUrl) VALUES (?,?,?,?,?,?)', cardRows);
    await tx.run("INSERT OR REPLACE INTO Meta (key, value) VALUES ('catalogSyncedAt', ?)", [String(now())]);
  });

  return { sets: setRows.length, cards: cardRows.length, skippedCards };
}

/** Sets from the Scarlet & Violet / Mega era print a set code ("SVI") on the card. */
export const printsSetCode = (setId: string) => /^(sv|me)/i.test(setId);

/**
 * Best-effort second pass: fetch per-set detail (abbreviation, serie, release date) for it/en sets
 * that print a set code. Failures are skipped; the next sync retries. Not part of the all-or-nothing write.
 */
export async function enrichSets(db: Db, fetchJson: FetchJson, concurrency = 6): Promise<number> {
  const targets = (await db.all<{ id: string; lang: string }>('SELECT id, lang FROM CatalogSet WHERE lang != ?', ['ja'])).filter((s) => printsSetCode(s.id));
  const updates: SqlValue[][] = [];
  let next = 0;
  const worker = async () => {
    while (next < targets.length) {
      const t = targets[next++];
      try {
        const d = (await fetchJson(`/${t.lang}/sets/${encodeURIComponent(t.id)}`)) as SetDetail;
        updates.push([d.abbreviation?.official ?? d.abbreviation?.normal ?? null, d.serie?.id ?? null, d.releaseDate ?? null, t.id, t.lang]);
      } catch { /* skipped; retried on the next sync */ }
    }
  };
  await Promise.all(Array.from({ length: Math.min(concurrency, targets.length) }, worker));
  if (updates.length)
    await db.transaction((tx) =>
      tx.runMany('UPDATE CatalogSet SET abbreviation = COALESCE(?, abbreviation), serie = COALESCE(?, serie), releaseDate = COALESCE(?, releaseDate) WHERE id = ? AND lang = ?', updates),
    );
  return updates.length;
}
