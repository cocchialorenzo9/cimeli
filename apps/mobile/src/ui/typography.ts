/**
 * Inter for reading (body, labels, numbers), Space Grotesk for display (titles, headings, set codes), as in the
 * design canvas. Each weight is its own font file, so styles pick a face here instead of setting fontWeight:
 * fontWeight on top of a single-weight custom font makes iOS fall back to the system font.
 */
export const font = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  displayMedium: 'SpaceGrotesk_500Medium',
  display: 'SpaceGrotesk_600SemiBold',
  displayBold: 'SpaceGrotesk_700Bold',
} as const;
