/**
 * TCGdex card ids are "<setId>-<localId>". Set ids can themselves contain dashes
 * ("P-A" in TCG Pocket) and local ids can be symbols ("exu-!"), so splitting on the
 * first dash is wrong. Instead pick the longest known set id that prefixes the card id.
 * Returns null when no known set matches (the card is skipped by the sync).
 */
export function parseCardId(id: string, setIds: ReadonlySet<string>): { setId: string; localId: string } | null {
  let best: string | null = null;
  for (let i = id.indexOf('-'); i !== -1; i = id.indexOf('-', i + 1)) {
    const prefix = id.slice(0, i);
    if (setIds.has(prefix) && i + 1 < id.length) best = prefix; // later dash = longer prefix
  }
  return best ? { setId: best, localId: id.slice(best.length + 1) } : null;
}
