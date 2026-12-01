export type CardInfo = { setId: string; number: string; name: string; nameEn: string | null; illustrator: string | null; rarity: string | null };

const cache = new Map<string, CardInfo | null>();
const speciesCache = new Map<number, string | null>();

/** Official English species name for a Pokédex number (PokeAPI; only the number is sent). */
async function englishSpecies(dexId: number): Promise<string | null> {
  if (speciesCache.has(dexId)) return speciesCache.get(dexId)!;
  try {
    const res = await fetch(`https://pokeapi.co/api/v2/pokemon-species/${dexId}`);
    if (!res.ok) return null;
    const d = await res.json();
    const n = (d.names as { name: string; language: { name: string } }[]).find((x) => x.language.name === 'en')?.name ?? null;
    speciesCache.set(dexId, n);
    return n;
  } catch {
    return null;
  }
}

/** Card suffix kept from the Japanese name so "リザードンex" becomes "Charizard ex". */
const SUFFIX = /(VSTAR|VMAX|V-UNION|GX|EX|ex|V)$/;

/** Spike-only live lookup against TCGdex (the real app reads the local catalogue instead). */
export async function lookupCard(setId: string, number: string, lang = 'ja'): Promise<CardInfo | null> {
  const key = `${lang}/${setId}-${number}`;
  if (cache.has(key)) return cache.get(key)!;
  try {
    // the catalogue pads local ids differently per set ("009", "09", "9"): try each
    const n = String(Number(number));
    let d: any = null;
    for (const local of [n.padStart(3, '0'), n.padStart(2, '0'), n]) {
      const res = await fetch(`https://api.tcgdex.net/v2/${lang}/cards/${encodeURIComponent(setId)}-${local}`);
      if (res.ok) { d = await res.json(); break; }
    }
    if (!d) { cache.set(key, null); return null; }
    const dex: number | undefined = Array.isArray(d.dexId) ? d.dexId[0] : undefined;
    const species = dex ? await englishSpecies(dex) : null;
    const suffix = (d.name ?? '').match(SUFFIX)?.[1];
    const nameEn = species ? (suffix ? `${species} ${suffix}` : species) : null;
    const info: CardInfo = { setId, number, name: d.name ?? '?', nameEn, illustrator: d.illustrator ?? null, rarity: d.rarity ?? null };
    cache.set(key, info);
    return info;
  } catch {
    return null; // network error: don't cache, try again on the next change
  }
}
