/** Minimal async SQL surface. The app uses expo-sqlite; tests use node:sqlite. */
export type SqlValue = string | number | null;

export interface Db {
  exec(sql: string): Promise<void>;
  run(sql: string, params?: SqlValue[]): Promise<void>;
  /** Run one statement once per row (prepared once). */
  runMany(sql: string, rows: SqlValue[][]): Promise<void>;
  all<T>(sql: string, params?: SqlValue[]): Promise<T[]>;
  /** All-or-nothing: if `fn` throws, every write inside it is rolled back. */
  transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T>;
}
