import type { Db } from './types';

export const LANGS = ['ja', 'it', 'en'] as const;
export type Lang = (typeof LANGS)[number];

const SCHEMA = `
CREATE TABLE IF NOT EXISTS CatalogSet (
  id TEXT NOT NULL, lang TEXT NOT NULL, name TEXT NOT NULL,
  abbreviation TEXT, serie TEXT, releaseDate TEXT,
  cardCountOfficial INTEGER NOT NULL, cardCountTotal INTEGER NOT NULL, logoUrl TEXT,
  PRIMARY KEY (id, lang)
);
CREATE TABLE IF NOT EXISTS CatalogCard (
  id TEXT NOT NULL, lang TEXT NOT NULL, setId TEXT NOT NULL, localId TEXT NOT NULL,
  name TEXT NOT NULL, imageUrl TEXT, illustrator TEXT, rarity TEXT,
  variantsJson TEXT, pricingJson TEXT, detailFetchedAt INTEGER,
  PRIMARY KEY (id, lang)
);
CREATE TABLE IF NOT EXISTS CatalogSerie (
  id TEXT NOT NULL, lang TEXT NOT NULL, name TEXT NOT NULL, position INTEGER NOT NULL,
  PRIMARY KEY (id, lang)
);
CREATE INDEX IF NOT EXISTS CatalogCard_set ON CatalogCard (setId, lang);
CREATE INDEX IF NOT EXISTS CatalogCard_name ON CatalogCard (name);
CREATE TABLE IF NOT EXISTS OwnedCopy (
  id INTEGER PRIMARY KEY AUTOINCREMENT, cardId TEXT NOT NULL, language TEXT NOT NULL, variant TEXT NOT NULL,
  condition TEXT, quantity INTEGER NOT NULL CHECK (quantity >= 1), addedAt INTEGER NOT NULL, photoUri TEXT
);
CREATE INDEX IF NOT EXISTS OwnedCopy_card ON OwnedCopy (cardId);
CREATE TABLE IF NOT EXISTS ScanEvent (
  id INTEGER PRIMARY KEY AUTOINCREMENT, cardId TEXT, candidatesJson TEXT NOT NULL, language TEXT,
  photoUri TEXT, takenAt INTEGER NOT NULL, addedToDex INTEGER NOT NULL DEFAULT 0
);
-- national dex numbers of a card, one row per Pokémon (tag-team cards have several); dexId 0 = checked, no Pokémon (Trainer, Energy).
-- Separate from CatalogCard so a catalogue re-sync (which deletes and re-inserts those rows) cannot erase it.
CREATE TABLE IF NOT EXISTS CatalogCardDex (
  cardId TEXT NOT NULL, lang TEXT NOT NULL, dexId INTEGER NOT NULL,
  PRIMARY KEY (cardId, lang, dexId)
);
CREATE INDEX IF NOT EXISTS CatalogCardDex_dex ON CatalogCardDex (dexId);
CREATE TABLE IF NOT EXISTS Binder (
  id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, kind TEXT NOT NULL CHECK (kind IN ('set','picks')),
  setId TEXT, lang TEXT, createdAt INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS BinderSlot (
  binderId INTEGER NOT NULL, position INTEGER NOT NULL, cardId TEXT NOT NULL,
  UNIQUE (binderId, position), UNIQUE (binderId, cardId)
);
CREATE INDEX IF NOT EXISTS BinderSlot_card ON BinderSlot (cardId);
CREATE TABLE IF NOT EXISTS Meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
`;

export async function migrate(db: Db): Promise<void> {
  await db.exec(SCHEMA);
}
