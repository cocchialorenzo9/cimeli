export type ScoredCandidate = { tcgdexId: string | null; confidence: number | null };

export const MIN_CONFIDENCE = 0.9;
export const MIN_LEAD = 0.15;

/**
 * Auto-accept rule for scored (vendor / model) candidates, sorted best first:
 * the top one needs a catalogue id, confidence >= 0.90, and a lead of >= 0.15 over the runner-up.
 * A candidate with no confidence never auto-accepts; a missing runner-up counts as 0;
 * runner-ups with no catalogue id are ignored when computing the lead.
 */
export function shouldAutoAccept(candidates: ScoredCandidate[]): boolean {
  const [top, ...rest] = candidates;
  if (!top || !top.tcgdexId || top.confidence == null) return false;
  if (top.confidence < MIN_CONFIDENCE) return false;
  const runnerUp = rest.find((c) => c.tcgdexId != null);
  const runnerConfidence = runnerUp?.confidence ?? 0;
  return top.confidence - runnerConfidence >= MIN_LEAD - 1e-9;
}
