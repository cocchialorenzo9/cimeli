import type { en } from './en';

export const it: typeof en = {
  tabs: { sets: 'Espansioni', scan: 'Scansiona', collection: 'Collezione', settings: 'Impostazioni' },
  gate: {
    downloading: 'Scarico il catalogo delle carte…',
    hint: 'Download una tantum, circa 5 MB.',
    error: 'Impossibile scaricare il catalogo. Collegati a internet e riprova.',
    retry: 'Riprova',
  },
  sets: { enOnly: 'Solo EN', allSeries: 'Tutte', empty: 'Ancora nessuna espansione in questa lingua.' },
  setPage: { all: 'Tutte', owned: 'Possedute', missing: 'Mancanti', search: 'Cerca nome o numero', empty: 'Nessuna carta corrisponde.' },
  variant: { normal: 'Normale', holo: 'Holo', reverse: 'Reverse holo', firstEdition: '1ª Edizione' },
  card: {
    set: 'Espansione', number: 'Numero', illustrator: 'Illustratore', rarity: 'Rarità', variants: 'Varianti',
    copies: 'Le mie copie', noCopies: 'Non possiedi ancora questa carta.', copyLine: '{{quantity}} × {{variant}} · {{language}}',
    price: 'Trend Cardmarket {{trend}} · min. {{low}} · tutte le lingue · agg. {{date}}',
    priceNoLow: 'Trend Cardmarket {{trend}} · tutte le lingue · agg. {{date}}',
    noPrice: 'Nessun prezzo Cardmarket', offline: 'Dettagli non disponibili offline.', notFound: 'Carta non trovata.',
  },
};
