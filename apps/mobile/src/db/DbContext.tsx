import { createContext, useContext, type ReactNode } from 'react';
import type { Db } from './types';

const Ctx = createContext<Db | null>(null);

export const DbProvider = ({ db, children }: { db: Db; children: ReactNode }) => <Ctx.Provider value={db}>{children}</Ctx.Provider>;

export function useDb(): Db {
  const db = useContext(Ctx);
  if (!db) throw new Error('useDb must be used inside <DbProvider>');
  return db;
}
