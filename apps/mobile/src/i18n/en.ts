export const en = {
  tabs: { sets: 'Sets', scan: 'Scan', collection: 'Collection', settings: 'Settings' },
  gate: {
    downloading: 'Downloading the card catalogue…',
    hint: 'One-time download, about 5 MB.',
    error: "Couldn't download the catalogue. Connect to the internet and try again.",
    retry: 'Try again',
  },
  sets: {
    enOnly: 'EN only', allSeries: 'All', empty: 'No sets in this language yet.', search: 'Search sets', noMatch: 'No sets match.',
    favourites: 'Favourites', started: 'Started', all: 'All sets', star: 'Add {{name}} to favourites', unstar: 'Remove {{name}} from favourites', cards: '{{count}} cards',
  },
  setPage: { all: 'All', owned: 'Owned', missing: 'Missing', search: 'Search name or number', empty: 'No cards match.' },
  variant: { normal: 'Normal', holo: 'Holo', reverse: 'Reverse holo', firstEdition: '1st Edition' },
  card: {
    add: 'Add to collection', removeOne: 'Remove one: {{line}}', removeLast: 'Remove your last copy?', remove: 'Remove', keep: 'Keep',
    set: 'Set', number: 'Number', illustrator: 'Illustrator', rarity: 'Rarity', variants: 'Variants',
    copies: 'My copies', noCopies: "You don't own this card yet.", copyLine: '{{quantity}} × {{variant}} · {{language}}',
    price: 'Cardmarket trend {{trend}} · low {{low}} · all languages · updated {{date}}',
    priceNoLow: 'Cardmarket trend {{trend}} · all languages · updated {{date}}',
    noPrice: 'No Cardmarket price', offline: 'Details unavailable offline.', notFound: 'Card not found.',
  },
  scan: {
    allowCamera: 'Allow camera', openSettings: 'Open Settings', cameraWhy: 'Cimeli reads the code printed at the bottom of each card.', findCard: 'Find a card',
    hint: 'Fit the card in the frame', cameraPermission: 'Camera permission needed', noCamera: 'No camera available',
    isThis: 'Is this:', pickOne: 'Which one is it?', notIdentified: 'Not identified', search: 'Search by name or number',
    noResults: 'No cards found.', add: 'Add', addNext: 'Add + scan next', notThis: 'Not this one', close: 'Close',
    alreadyHave: 'You already have this card ({{quantity}}).', addAnother: 'Add another', cancel: 'Cancel', variant: 'Variant',
    enOnly: 'EN only', error: "Couldn't save the card. Try again.", added: '✓ Added {{name}}',
  },
  collection: { cards: 'My cards', history: 'History', emptyCards: 'No cards yet. Scan one to start your collection.', emptyHistory: 'Nothing scanned yet.' },
  settings: {
    dragLang: 'Reorder {{name}}', moveUp: 'Move up', moveDown: 'Move down',
    language: 'App language', system: 'System', cardLangs: 'Card languages', cardLangsHint: 'Sets and search show only these. Drag ≡ to change their order.', lastLang: 'Keep at least one language.',
    langName: { ja: 'Japanese', it: 'Italian', en: 'English' }, catalogue: 'Card catalogue', lastSynced: 'Last updated {{date}}', neverSynced: 'Not downloaded yet',
    resync: 'Update catalogue', syncing: 'Updating…', synced: 'Catalogue updated.', syncFailed: "Couldn't update. Your current catalogue is unchanged.", version: 'Version {{version}}',
  },
};
