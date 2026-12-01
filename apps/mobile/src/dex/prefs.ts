import { getMeta, setMeta } from '../db/meta';
import { LANGS, type Lang } from '../db/schema';
import type { Db } from '../db/types';

const CARD_LANGS_KEY = 'cardLangs';
const FAV_SETS_KEY = 'favSets';

const isLang = (v: string): v is Lang => (LANGS as readonly string[]).includes(v);

const LANG_ORDER_KEY = 'cardLangOrder';

/** Every language, in the user's order (Settings, drag to reorder). Unknown or missing ones fall back to catalogue order. */
export async function getLangOrder(db: Db): Promise<Lang[]> {
  const saved = ((await getMeta(db, LANG_ORDER_KEY)) ?? '').split(',').filter(isLang);
  const uniq = saved.filter((l, i) => saved.indexOf(l) === i);
  return [...uniq, ...LANGS.filter((l) => !uniq.includes(l))];
}

export async function setLangOrder(db: Db, order: Lang[]): Promise<Lang[]> {
  const uniq = order.filter((l, i) => isLang(l) && order.indexOf(l) === i);
  const full = [...uniq, ...LANGS.filter((l) => !uniq.includes(l))];
  await setMeta(db, LANG_ORDER_KEY, full.join(','));
  return full;
}

/** Card languages the user collects, in the user's order (the first one opens on Sets). Default: all; never empty. */
export async function getCardLangs(db: Db): Promise<Lang[]> {
  const [raw, order] = await Promise.all([getMeta(db, CARD_LANGS_KEY), getLangOrder(db)]);
  const picked = (raw ?? '').split(',').filter(isLang);
  return picked.length > 0 ? order.filter((l) => picked.includes(l)) : order;
}

/** Saves the card languages; an empty choice is refused (the last language cannot be turned off). */
export async function setCardLangs(db: Db, langs: Lang[]): Promise<Lang[]> {
  if (!langs.some(isLang)) return getCardLangs(db);
  await setMeta(db, CARD_LANGS_KEY, LANGS.filter((l) => langs.includes(l)).join(','));
  return getCardLangs(db);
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
