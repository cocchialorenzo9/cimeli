/** TCGdex gives image/logo base URLs without an extension: "<base>/low.webp" for tiles, "<base>/high.webp" for the big picture. */
export const cardImageUri = (base: string | null | undefined, size: 'low' | 'high' = 'low'): string | null => (base ? `${base}/${size}.webp` : null);

export const setLogoUri = (logo: string | null | undefined): string | null => (logo ? `${logo}.webp` : null);
