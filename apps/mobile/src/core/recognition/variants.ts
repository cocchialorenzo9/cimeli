export type Variant = 'normal' | 'holo' | 'reverse' | 'firstEdition';
const ORDER: Variant[] = ['normal', 'holo', 'reverse']; // 1st Edition is never prefilled

/** Variants TCGdex lists for a card (`{normal, reverse, holo, firstEdition}` booleans as JSON). Unknown -> []. */
export function listedVariants(variantsJson: string | null | undefined): Variant[] {
  if (!variantsJson) return [];
  try {
    const v = JSON.parse(variantsJson) as Record<string, unknown>;
    return (['normal', 'holo', 'reverse', 'firstEdition'] as const).filter((k) => v[k] === true);
  } catch {
    return [];
  }
}

/** Vendor / printed finish words -> variant. */
export function finishToVariant(finish: string | null | undefined): Variant | null {
  const f = (finish ?? '').toLowerCase().replace(/[^a-z]/g, '');
  if (!f) return null;
  if (f.includes('reverse')) return 'reverse';
  if (f.includes('1st') || f.includes('first')) return 'firstEdition';
  if (f === 'holo' || f === 'holofoil' || f === 'foil') return 'holo';
  if (f === 'normal' || f === 'nonholo') return 'normal';
  return null;
}

/**
 * Variant prefill: the reported finish if TCGdex lists it for this card, else the first listed of
 * normal > holo > reverse. When the card's variants are not known yet (detail not fetched), "normal".
 * Never prefills 1st Edition, even when the finish says so.
 */
export function prefillVariant(listed: Variant[], finish?: string | null): Variant {
  const f = finishToVariant(finish);
  if (f && f !== 'firstEdition' && (listed.length === 0 || listed.includes(f))) return f;
  return ORDER.find((v) => listed.includes(v)) ?? 'normal';
}
