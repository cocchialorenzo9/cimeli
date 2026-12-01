import type { Db } from '../db/types';

const DAY = 86_400_000;
export const PURGE_AFTER_DAYS = 30;
export const WARN_BEFORE_DAYS = 3;

export type ScanEvent = { id: number; cardId: string | null; candidatesJson: string; language: string | null; photoUri: string | null; takenAt: number; addedToDex: number };

export async function recordScan(
  db: Db,
  s: { cardId?: string | null; candidates?: unknown[]; language?: string | null; photoUri?: string | null; addedToDex?: boolean; now?: number },
): Promise<number> {
  const r = await db.run(
    'INSERT INTO ScanEvent (cardId, candidatesJson, language, photoUri, takenAt, addedToDex) VALUES (?,?,?,?,?,?)',
    [s.cardId ?? null, JSON.stringify(s.candidates ?? []), s.language ?? null, s.photoUri ?? null, s.now ?? Date.now(), s.addedToDex ? 1 : 0],
  );
  return r.lastInsertRowId;
}

export const markScanAdded = (db: Db, id: number) => db.run('UPDATE ScanEvent SET addedToDex = 1 WHERE id = ?', [id]);

/** Only scans that were identified (have a card) and never added are ever purged; unidentified or pending scans stay until the user deletes them. */
const PURGEABLE = 'cardId IS NOT NULL AND addedToDex = 0';

/** Deletes identified-but-unadded scans older than 30 days. Returns their photo URIs so the caller can delete the files. */
export async function purgeScans(db: Db, now = Date.now()): Promise<string[]> {
  const cutoff = now - PURGE_AFTER_DAYS * DAY;
  return db.transaction(async (tx) => {
    const old = await tx.all<{ id: number; photoUri: string | null }>(`SELECT id, photoUri FROM ScanEvent WHERE ${PURGEABLE} AND takenAt <= ?`, [cutoff]);
    await tx.run(`DELETE FROM ScanEvent WHERE ${PURGEABLE} AND takenAt <= ?`, [cutoff]);
    return old.flatMap((o) => (o.photoUri ? [o.photoUri] : []));
  });
}

/** Scans that will be purged within the next 3 days (for the Cronologia banner). */
export async function scansExpiringSoon(db: Db, now = Date.now()): Promise<ScanEvent[]> {
  const purgeCutoff = now - PURGE_AFTER_DAYS * DAY;
  const warnCutoff = now - (PURGE_AFTER_DAYS - WARN_BEFORE_DAYS) * DAY;
  return db.all<ScanEvent>(`SELECT * FROM ScanEvent WHERE ${PURGEABLE} AND takenAt > ? AND takenAt <= ? ORDER BY takenAt`, [purgeCutoff, warnCutoff]);
}

export const listScans = (db: Db) => db.all<ScanEvent>('SELECT * FROM ScanEvent ORDER BY takenAt DESC, id DESC');
