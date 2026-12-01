export type SetInfo = { id: string; official: number };

export type FrameRead = {
  /** card number as a plain integer string: "009", "09" and "9" all become "9" */
  number: string;
  total: string;
  /** sets whose official total equals the printed total */
  candidates: string[];
  /** the candidate the OCR text points to (exact or one-character-off), if any */
  setId: string | null;
};

// characters OCR commonly swaps: treated as equal when comparing set codes
const CONFUSABLE: Record<string, string> = { '0': 'o', 'O': 'o', '1': 'i', 'l': 'i', 'I': 'i', '5': 's', 'S': 's', '8': 'b', 'B': 'b', '2': 'z', 'Z': 'z' };
const canon = (s: string) => [...s.toLowerCase().replace(/[^a-z0-9+.\-]/gi, '')].map((c) => CONFUSABLE[c] ?? c).join('');

function distance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 1) return 9;
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}

/**
 * One frame of OCR text -> number/total plus the set it most likely belongs to.
 * The number/total pair must be consistent with the catalogue (some set has that total).
 * The set code is only used to choose among the sets that already fit the total.
 */
export function readFrame(text: string, sets: SetInfo[]): FrameRead | null {
  for (const m of text.matchAll(/(\d{1,3})\s*\/\s*(\d{2,3})/g)) {
    const total = Number(m[2]);
    const candidates = sets.filter((s) => s.official === total);
    if (candidates.length === 0) continue;
    const tokens = text.split(/\s+/).filter((t) => t.length >= 2 && t.length <= 6);
    let best: { id: string; d: number } | null = null;
    let tie = false;
    for (const c of candidates) {
      const cc = canon(c.id);
      const d = Math.min(...tokens.map((t) => distance(canon(t), cc)));
      if (!best || d < best.d) { best = { id: c.id, d }; tie = false; }
      else if (d === best.d) tie = true;
    }
    const setId = best && best.d <= 1 && !tie ? best.id : candidates.length === 1 ? candidates[0].id : null;
    return { number: String(Number(m[1])), total: String(Number(m[2])), candidates: candidates.map((c) => c.id), setId };
  }
  return null;
}

/** Printed form of a card number: zero-padded to the width of the total (9 of 106 -> "009"). */
export const padNumber = (number: string, total: string) => number.padStart(Math.max(total.length, 2), '0');
