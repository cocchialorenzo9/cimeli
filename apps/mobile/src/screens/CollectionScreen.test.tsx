import { render, screen, userEvent } from '@testing-library/react-native';
import '../i18n';
import { addCopy } from '../dex/dex';
import { recordScan } from '../dex/scans';
import { memoryDb } from '../db/testDb';
import { migrate } from '../db/schema';
import type { Db } from '../db/types';
import { queryCollection, listHistory } from '../dex/collection';
import { CollectionScreen } from './CollectionScreen';

let db: Db;
beforeEach(async () => {
  db = memoryDb();
  await migrate(db);
  await db.run("INSERT INTO CatalogCard (id, lang, setId, localId, name, imageUrl) VALUES ('SV8-031','ja','SV8','031','Pikachu ex','https://i/31'), ('sv01-001','it','sv01','001','Sprigatito',NULL), ('sv01-001','en','sv01','001','Sprigatito EN',NULL)");
});

describe('queries', () => {
  it('collection: one row per card, copies summed, newest addition first, shown in the copy language', async () => {
    await addCopy(db, { cardId: 'SV8-031', language: 'ja', variant: 'normal' }, { now: 10 });
    await addCopy(db, { cardId: 'SV8-031', language: 'ja', variant: 'holo' }, { now: 20 });
    await addCopy(db, { cardId: 'sv01-001', language: 'en', variant: 'normal' }, { now: 30 });
    const rows = await queryCollection(db);
    expect(rows.map((r) => [r.cardId, r.quantity, r.name])).toEqual([['sv01-001', 1, 'Sprigatito EN'], ['SV8-031', 2, 'Pikachu ex']]);
  });

  it('collection: a card missing from the catalogue is skipped, not shown broken', async () => {
    await addCopy(db, { cardId: 'gone-1', language: 'ja', variant: 'normal' });
    expect(await queryCollection(db)).toEqual([]);
  });

  it('history: only scans that were added, newest first', async () => {
    await recordScan(db, { cardId: 'SV8-031', language: 'ja', addedToDex: true, now: 100 });
    await recordScan(db, { cardId: 'sv01-001', language: 'it', addedToDex: true, now: 200 });
    await recordScan(db, { cardId: 'sv01-001', language: 'it', addedToDex: false, now: 300 }); // never added: not in the log
    await recordScan(db, { cardId: null, addedToDex: true, now: 400 });
    expect((await listHistory(db)).map((h) => [h.cardId, h.lang])).toEqual([['sv01-001', 'it'], ['SV8-031', 'ja']]);
  });
});

describe('CollectionScreen', () => {
  it('lists my cards with quantities and opens one', async () => {
    await addCopy(db, { cardId: 'SV8-031', language: 'ja', variant: 'normal' });
    await addCopy(db, { cardId: 'SV8-031', language: 'ja', variant: 'holo' });
    const onOpenCard = jest.fn();
    const user = userEvent.setup();
    await render(<CollectionScreen db={db} onOpenCard={onOpenCard} />);
    expect(await screen.findByText('Pikachu ex')).toBeTruthy();
    expect(screen.getByText('×2')).toBeTruthy();
    await user.press(screen.getByLabelText('Pikachu ex SV8 · 031 · JA'));
    expect(onOpenCard).toHaveBeenCalledWith('SV8-031', 'ja');
  });

  it('shows empty states for cards and history', async () => {
    const user = userEvent.setup();
    await render(<CollectionScreen db={db} onOpenCard={() => {}} />);
    expect(await screen.findByText('No cards yet. Scan one to start your collection.')).toBeTruthy();
    await user.press(screen.getByRole('tab', { name: 'History' }));
    expect(screen.getByText('Nothing scanned yet.')).toBeTruthy();
  });

  it('History tab lists the scan log with the date', async () => {
    await recordScan(db, { cardId: 'sv01-001', language: 'it', addedToDex: true, now: Date.UTC(2026, 11, 1, 12) });
    const user = userEvent.setup();
    await render(<CollectionScreen db={db} onOpenCard={() => {}} />);
    await user.press(await screen.findByRole('tab', { name: 'History' }));
    expect(await screen.findByText('Sprigatito')).toBeTruthy();
    expect(screen.getByText(new Date(Date.UTC(2026, 11, 1, 12)).toLocaleDateString('en'))).toBeTruthy();
  });
});
