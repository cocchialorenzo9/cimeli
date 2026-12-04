import type { Lang } from '../db/schema';
import type { Db } from '../db/types';
import { identify, type Identification } from '../core/recognition/resolver';
import type { SetInfo } from '../core/recognition/resolve';
import type { Stable } from '../core/recognition/stabilizer';

/**
 * Set codes the OCR can be matched against, from the local catalogue: every set id plus the printed
 * abbreviation ("SVI") where there is one, with the official card count printed after the slash.
 */
export async function loadSetInfos(db: Db): Promise<SetInfo[]> {
  const rows = await db.all<{ id: string; abbreviation: string | null; official: number }>('SELECT DISTINCT id, abbreviation, cardCountOfficial AS official FROM CatalogSet');
  const seen = new Set<string>();
  const out: SetInfo[] = [];
  for (const r of rows)
    for (const code of [r.id, r.abbreviation]) {
      if (!code) continue;
      const key = `${code.toLowerCase()}|${r.official}`;
      if (!seen.has(key)) { seen.add(key); out.push({ id: code, official: r.official }); }
    }
  return out;
}

/** A locked reading (number/total plus the voted set) -> catalogue card(s). Works offline. */
export function identifyStable(db: Db, stable: Stable, printedLang: Lang | null): Promise<Identification> {
  return identify(db, { setCode: stable.setId, lang: printedLang, number: stable.number, total: stable.total });
}
