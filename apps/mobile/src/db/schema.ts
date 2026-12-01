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
CREATE INDEX IF NOT EXISTS CatalogCard_set ON CatalogCard (setId, lang);
CREATE INDEX IF NOT EXISTS CatalogCard_name ON CatalogCard (name);
CREATE TABLE IF NOT EXISTS Meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
`;

export async function migrate(db: Db): Promise<void> {
  await db.exec(SCHEMA);
}
