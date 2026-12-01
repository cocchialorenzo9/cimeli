export type FetchJson = (path: string) => Promise<unknown>;

const BASE = 'https://api.tcgdex.net/v2';

/** Production fetcher: path like "/ja/cards". Throws on any non-2xx so a sync never half-succeeds. */
export const tcgdexFetch: FetchJson = async (path) => {
  const res = await fetch(BASE + path);
  if (!res.ok) throw new Error(`TCGdex ${path}: HTTP ${res.status}`);
  return res.json();
};

export type SetSummary = { id: string; name: string; logo?: string; cardCount: { total: number; official: number }; serie?: { id: string } };
export type CardSummary = { id: string; localId: string; name: string; image?: string };
export type SetDetail = { id: string; abbreviation?: { official?: string; normal?: string }; releaseDate?: string; serie?: { id: string; name?: string } };
export type SerieSummary = { id: string; name: string };
export type SerieDetail = { id: string; name: string; sets?: { id: string }[] };
