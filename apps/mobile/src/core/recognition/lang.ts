import type { Lang } from '../../db/schema';

const PRINTED: Record<string, Lang> = { JA: 'ja', JP: 'ja', IT: 'it', EN: 'en' };

/** Language marker printed in the code line ("SVI IT 001/198"). Upper case only, so ordinary words never match. */
export function detectPrintedLang(text: string): Lang | null {
  const m = text.match(/(?:^|[\s,.])(JA|JP|IT|EN)(?=[\s,.]|$)/);
  return m ? PRINTED[m[1]] : null;
}
