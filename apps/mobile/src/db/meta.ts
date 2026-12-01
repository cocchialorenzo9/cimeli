import type { Db } from './types';

export async function getMeta(db: Db, key: string): Promise<string | null> {
  const rows = await db.all<{ value: string }>('SELECT value FROM Meta WHERE key = ?', [key]);
  return rows[0]?.value ?? null;
}

export async function setMeta(db: Db, key: string, value: string): Promise<void> {
  await db.run('INSERT OR REPLACE INTO Meta (key, value) VALUES (?, ?)', [key, value]);
}
