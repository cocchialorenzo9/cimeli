import type { en } from './en';

export const it: typeof en = {
  tabs: { sets: 'Espansioni', scan: 'Scansiona', collection: 'Collezione', settings: 'Impostazioni' },
  gate: {
    downloading: 'Scarico il catalogo delle carte…',
    hint: 'Download una tantum, circa 5 MB.',
    error: 'Impossibile scaricare il catalogo. Collegati a internet e riprova.',
    retry: 'Riprova',
  },
  sets: {
    enOnly: 'Solo EN', allSeries: 'Tutte', empty: 'Ancora nessuna espansione in questa lingua.', search: 'Cerca espansioni', noMatch: 'Nessuna espansione corrisponde.',
    favourites: 'Preferite', started: 'Iniziate', all: 'Tutte le espansioni', star: 'Aggiungi {{name}} alle preferite', unstar: 'Togli {{name}} dalle preferite', cards: '{{count}} carte',
  },
  setPage: { all: 'Tutte', owned: 'Possedute', missing: 'Mancanti', search: 'Cerca nome o numero', empty: 'Nessuna carta corrisponde.' },
  variant: { normal: 'Normale', holo: 'Holo', reverse: 'Reverse holo', firstEdition: '1ª Edizione' },
  card: {
    add: 'Aggiungi alla collezione', removeOne: 'Togline una: {{line}}', removeLast: 'Rimuovere la tua ultima copia?', remove: 'Rimuovi', keep: 'Tieni',
    set: 'Espansione', number: 'Numero', illustrator: 'Illustratore', rarity: 'Rarità', variants: 'Varianti',
    copies: 'Le mie copie', noCopies: 'Non possiedi ancora questa carta.', copyLine: '{{quantity}} × {{variant}} · {{language}}',
    price: 'Trend Cardmarket {{trend}} · min. {{low}} · tutte le lingue · agg. {{date}}',
    priceNoLow: 'Trend Cardmarket {{trend}} · tutte le lingue · agg. {{date}}',
    noPrice: 'Nessun prezzo Cardmarket', offline: 'Dettagli non disponibili offline.', notFound: 'Carta non trovata.',
  },
  scan: {
    allowCamera: 'Consenti la fotocamera', openSettings: 'Apri Impostazioni', cameraWhy: 'Cimeli legge il codice stampato in fondo a ogni carta.', findCard: 'Trova una carta',
    hint: 'Inquadra la carta', cameraPermission: 'Serve il permesso per la fotocamera', noCamera: 'Nessuna fotocamera disponibile',
    isThis: 'È questa:', pickOne: 'Quale è?', notIdentified: 'Non identificata', search: 'Cerca per nome o numero',
    noResults: 'Nessuna carta trovata.', add: 'Aggiungi', addNext: 'Aggiungi + scansiona la prossima', notThis: 'Non è questa', close: 'Chiudi',
    alreadyHave: 'Hai già questa carta ({{quantity}}).', addAnother: 'Aggiungine un\'altra', cancel: 'Annulla', variant: 'Variante',
    enOnly: 'Solo EN', error: 'Impossibile salvare la carta. Riprova.', added: '✓ Aggiunta: {{name}}',
  },
  collection: { cards: 'Le mie carte', history: 'Cronologia', emptyCards: 'Ancora nessuna carta. Scansionane una per iniziare la collezione.', emptyHistory: 'Ancora nessuna scansione.' },
  settings: {
    dragLang: 'Riordina {{name}}', moveUp: 'Sposta su', moveDown: 'Sposta giù',
    language: "Lingua dell'app", system: 'Sistema', cardLangs: 'Lingue delle carte', cardLangsHint: 'Espansioni e ricerca mostrano solo queste. Trascina ≡ per cambiarne l’ordine.', lastLang: 'Tieni almeno una lingua.',
    langName: { ja: 'Giapponese', it: 'Italiano', en: 'Inglese' }, catalogue: 'Catalogo carte', lastSynced: 'Ultimo aggiornamento {{date}}', neverSynced: 'Non ancora scaricato',
    resync: 'Aggiorna il catalogo', syncing: 'Aggiornamento…', synced: 'Catalogo aggiornato.', syncFailed: 'Impossibile aggiornare. Il catalogo attuale è invariato.', version: 'Versione {{version}}',
  },
};
