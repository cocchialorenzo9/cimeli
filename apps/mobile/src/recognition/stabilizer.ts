import type { FrameRead } from './resolve';

export type Stable = { number: string; total: string; setId: string | null; candidates: string[]; votes: number };

/**
 * Votes over the last N frames. The card identity is number/total (read reliably);
 * the set is voted separately among the frames that agree on that number/total.
 */
export function createStabilizer({ window = 12, minVotes = 3, holdMs = 3000 } = {}) {
  let recent: FrameRead[] = [];
  let current: Stable | null = null;
  let lastSeen = 0;
  let lockedKey: string | null = null;
  let setTally = new Map<string, number>();
  let shownSet: string | null = null;

  return {
    push(read: FrameRead | null, now: number): Stable | null {
      if (read) {
        recent.push(read);
        if (recent.length > window) recent.shift();
        const counts = new Map<string, number>();
        for (const r of recent) counts.set(`${r.number}/${r.total}`, (counts.get(`${r.number}/${r.total}`) ?? 0) + 1);
        let key: string | null = null;
        for (const [k, n] of counts) if (n >= minVotes && (key == null || n > counts.get(key)!)) key = k;
        if (key) {
          const same = recent.filter((r) => `${r.number}/${r.total}` === key);
          // the set is tallied since this card was locked, and only changes when another set clearly overtakes it
          if (key !== lockedKey) { lockedKey = key; setTally = new Map(); shownSet = null; for (const r of same) if (r.setId) setTally.set(r.setId, (setTally.get(r.setId) ?? 0) + 1); }
          else { const l = same[same.length - 1]; if (l.setId) setTally.set(l.setId, (setTally.get(l.setId) ?? 0) + 1); }
          const ranked = [...setTally.entries()].sort((a, b) => b[1] - a[1]);
          const lead = ranked[0];
          if (lead && (shownSet == null || (lead[0] !== shownSet && lead[1] >= (setTally.get(shownSet) ?? 0) + 3))) shownSet = lead[0];
          const topSet = shownSet;
          const last = same[same.length - 1];
          current = { number: last.number, total: last.total, setId: topSet, candidates: last.candidates, votes: counts.get(key)! };
          lastSeen = now;
        }
      } else if (current && now - lastSeen > holdMs) {
        current = null;
        recent = [];
        lockedKey = null;
        shownSet = null;
      }
      return current;
    },
  };
}
