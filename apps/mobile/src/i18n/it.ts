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
};
