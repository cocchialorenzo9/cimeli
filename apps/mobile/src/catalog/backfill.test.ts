import { memoryDb } from '../db/testDb';
import { migrate } from '../db/schema';
import { getBackfillState, startBackfill, subscribeBackfill } from './backfill';

it('runs once at a time, reports progress, and ends not running', async () => {
  const db = memoryDb();
  await migrate(db);
  await db.run("INSERT INTO CatalogCard (id, lang, setId, localId, name) VALUES ('a-1','en','a','1','A'), ('a-2','en','a','2','B')");
  await db.run("INSERT INTO OwnedCopy (cardId, language, variant, quantity, addedAt) VALUES ('a-1','en','normal',1,1), ('a-2','en','normal',1,1)");
  const fetchJson = jest.fn(async () => ({ illustrator: 'x', dexId: [1] }));
  const seen: number[] = [];
  const off = subscribeBackfill(() => seen.push(getBackfillState().done));
  const first = startBackfill(db, fetchJson);
  expect(startBackfill(db, fetchJson)).toBe(first); // a second call joins the run
  expect(getBackfillState().running).toBe(true);
  await first;
  off();
  expect(fetchJson).toHaveBeenCalledTimes(2);
  expect(getBackfillState()).toEqual({ running: false, done: 2, total: 2 });
  expect(seen).toContain(1);
});
