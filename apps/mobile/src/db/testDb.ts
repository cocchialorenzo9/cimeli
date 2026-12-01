// Test-only: a real SQLite (node:sqlite) behind the same Db interface.
import { DatabaseSync } from 'node:sqlite';
import type { Db, SqlValue } from './types';

export function memoryDb(): Db {
  const raw = new DatabaseSync(':memory:');
  const db: Db = {
    exec: async (sql) => { raw.exec(sql); },
    run: async (sql, params = []) => {
      const r = raw.prepare(sql).run(...params);
      return { lastInsertRowId: Number(r.lastInsertRowid), changes: Number(r.changes) };
    },
    runMany: async (sql, rows) => { const s = raw.prepare(sql); for (const r of rows) s.run(...(r as SqlValue[])); },
    all: async <T>(sql: string, params: SqlValue[] = []) => raw.prepare(sql).all(...params) as T[],
    transaction: async (fn) => {
      raw.exec('BEGIN');
      try { const r = await fn(db); raw.exec('COMMIT'); return r; }
      catch (e) { raw.exec('ROLLBACK'); throw e; }
    },
  };
  return db;
}
