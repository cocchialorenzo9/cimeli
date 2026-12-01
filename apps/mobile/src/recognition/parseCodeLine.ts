export type CodeLine = {
  setCode: string | null;
  lang: string | null;
  number: string;
  total: string;
  raw: string;
};

const NUMBER_TOTAL = /(\d{1,3})\s*\/\s*(\d{2,3})/;
// Japanese / modern set codes: SV2a, S12a, SM11b, SWSH3, XY1, BW5, M1L
const JP_SET = /^(?:SV|SM|SWSH|XY|BW|S|M)\d{1,2}[A-Za-z]{0,2}$/i;
// Modern English/Italian etc: three capital letters (SVI, PAL, OBF)
const EN_SET = /^[A-Z]{3}$/;
const LANGS = new Set(['EN', 'IT', 'FR', 'DE', 'ES', 'PT', 'JA', 'JP']);

/** Extracts "SET [LANG] NNN/TTT" from OCR text. Returns null if no number/total pair is found. */
export function parseCodeLine(text: string): CodeLine | null {
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const m = NUMBER_TOTAL.exec(lines[i]);
    if (!m) continue;
    // Look at the same line first, then the neighbouring ones.
    const tokens = [lines[i], lines[i - 1] ?? '', lines[i + 1] ?? '']
      .join(' ')
      .split(/[\s,;]+/)
      .filter(Boolean);
    let setCode: string | null = null;
    let lang: string | null = null;
    for (const t of tokens) {
      if (setCode == null && JP_SET.test(t)) setCode = t;
      else if (setCode == null && EN_SET.test(t) && !LANGS.has(t)) setCode = t;
      else if (lang == null && LANGS.has(t.toUpperCase()) && t === t.toUpperCase()) lang = t;
    }
    return { setCode, lang, number: m[1], total: m[2], raw: lines[i].trim() };
  }
  return null;
}
