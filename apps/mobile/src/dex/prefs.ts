import { getMeta, setMeta } from '../db/meta';
import { LANGS, type Lang } from '../db/schema';
import type { Db } from '../db/types';

const CARD_LANGS_KEY = 'cardLangs';
const FAV_SETS_KEY = 'favSets';

const isLang = (v: string): v is Lang => (LANGS as readonly string[]).includes(v);

/** Card languages the user collects, in catalogue order. Default: all of them; never empty. */
export async function getCardLangs(db: Db): Promise<Lang[]> {
  const raw = await getMeta(db, CARD_LANGS_KEY);
  const picked = (raw ?? '').split(',').filter(isLang);
  return picked.length > 0 ? LANGS.filter((l) => picked.includes(l)) : [...LANGS];
}

/** Saves the card languages; an empty choice is refused (the last language cannot be turned off). */
export async function setCardLangs(db: Db, langs: Lang[]): Promise<Lang[]> {
  const clean = LANGS.filter((l) => langs.includes(l));
  if (clean.length === 0) return getCardLangs(db);
  await setMeta(db, CARD_LANGS_KEY, clean.join(','));
  return clean;
}

/** A set is the same printing only within a language (151 is SV2a in ja, sv03.5 in en), so favourites key on both. */
export const favKey = (lang: string, id: string) => `${lang}:${id}`;

export async function getFavSets(db: Db): Promise<Set<string>> {
  try {
    const v = JSON.parse((await getMeta(db, FAV_SETS_KEY)) ?? '[]');
    return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

/** Stars or un-stars a set and returns the new favourites. */
export async function toggleFavSet(db: Db, lang: string, id: string): Promise<Set<string>> {
  const favs = await getFavSets(db);
  const k = favKey(lang, id);
  if (favs.has(k)) favs.delete(k);
  else favs.add(k);
  await setMeta(db, FAV_SETS_KEY, JSON.stringify([...favs]));
  return favs;
}
