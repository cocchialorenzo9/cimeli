import * as SQLite from 'expo-sqlite';
import type { Db, SqlValue } from './types';

function wrap(raw: SQLite.SQLiteDatabase): Db {
  const db: Db = {
    exec: (sql) => raw.execAsync(sql),
    run: async (sql, params = []) => {
      const r = await raw.runAsync(sql, params);
      return { lastInsertRowId: r.lastInsertRowId, changes: r.changes };
    },
    runMany: async (sql, rows) => {
      const stmt = await raw.prepareAsync(sql);
      try { for (const r of rows) await stmt.executeAsync(r as SqlValue[]); }
      finally { await stmt.finalizeAsync(); }
    },
    all: (sql, params = []) => raw.getAllAsync(sql, params),
    transaction: (fn) => {
      let result: unknown;
      return raw
        .withExclusiveTransactionAsync(async (txn) => { result = await fn(wrap(txn as unknown as SQLite.SQLiteDatabase)); })
        .then(() => result as never);
    },
  };
  return db;
}

export async function openDb(name = 'cimeli.db'): Promise<Db> {
  return wrap(await SQLite.openDatabaseAsync(name));
}
