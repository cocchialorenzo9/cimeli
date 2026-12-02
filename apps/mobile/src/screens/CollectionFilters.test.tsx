import { act, render, screen, userEvent, waitFor } from '@testing-library/react-native';
import i18n from '../i18n';
import { memoryDb } from '../db/testDb';
import { migrate } from '../db/schema';
import type { Db } from '../db/types';
import { startBackfill } from '../catalog/backfill';
import { addCopy } from '../dex/dex';
import { CollectionScreen } from './CollectionScreen';

let db: Db;
beforeEach(async () => {
  await i18n.changeLanguage('en');
  db = memoryDb();
  await migrate(db);
  await db.run("INSERT INTO CatalogSet VALUES ('sv01','en','Scarlet',NULL,NULL,NULL,9,9,NULL)");
  for (const [id, n, name, art, dex] of [['sv01-001', '001', 'Gengar', 'Arita', 94], ['sv01-002', '002', 'Pikachu', 'Nishida', 25], ['sv01-003', '003', 'Gengar V', 'Nishida', 94]] as const) {
    await db.run('INSERT INTO CatalogCard (id, lang, setId, localId, name, illustrator, detailFetchedAt) VALUES (?,?,?,?,?,?,1)', [id, 'en', 'sv01', n, name, art]);
    await db.run('INSERT INTO CatalogCardDex VALUES (?,?,?)', [id, 'en', dex]);
    await addCopy(db, { cardId: id, language: 'en', variant: 'normal' });
  }
});

const open = (name: string) => screen.findByLabelText(new RegExp(`^${name} filter`));

describe('Cards filters', () => {
  it('the chip bar lists the five filters, and a Pokémon pick narrows the list, shows the count and a chip with the value', async () => {
    const user = userEvent.setup();
    await render(<CollectionScreen db={db} onOpenCard={() => {}} />);
    for (const k of ['Pokémon', 'Artist', 'Set', 'Language', 'Variant']) expect(await open(k)).toBeTruthy();
    await user.press(await open('Pokémon'));
    await user.press(await screen.findByLabelText('Gengar, 2 cards, not selected'));
    await user.press(screen.getByText('Done (1)'));
    expect(await screen.findByText('2 cards')).toBeTruthy();
    expect(screen.getByText('Pokémon: Gengar')).toBeTruthy();
    expect(screen.queryByText('Pikachu')).toBeNull();
    expect(screen.getByText('Gengar V')).toBeTruthy();
  });

  it('chips combine: AND between kinds; the x clears one chip', async () => {
    const user = userEvent.setup();
    await render(<CollectionScreen db={db} onOpenCard={() => {}} />);
    await user.press(await open('Pokémon'));
    await user.press(await screen.findByLabelText('Gengar, 2 cards, not selected'));
    await user.press(screen.getByText('Done (1)'));
    await user.press(await open('Artist'));
    await user.press(await screen.findByLabelText('Nishida, 2 cards, not selected'));
    await user.press(screen.getByText('Done (1)'));
    expect(await screen.findByText('1 card')).toBeTruthy();
    expect(screen.getByText('Gengar V')).toBeTruthy();
    await user.press(screen.getByLabelText('Clear Artist filter'));
    expect(await screen.findByText('2 cards')).toBeTruthy();
  });

  it('no match keeps the chips and offers Clear all; the empty-collection message stays separate', async () => {
    await db.run("INSERT INTO CatalogCardDex VALUES ('sv01-002','en',150)");
    const user = userEvent.setup();
    await render(<CollectionScreen db={db} onOpenCard={() => {}} />);
    await user.press(await open('Pokémon'));
    await user.press(await screen.findByLabelText('Gengar, 2 cards, not selected'));
    await user.press(screen.getByText('Done (1)'));
    await user.press(await open('Artist'));
    await user.press(await screen.findByLabelText('Arita, 1 card, not selected'));
    await user.press(screen.getByText('Done (1)'));
    await user.press(await open('Pokémon'));
    await user.press(await screen.findByLabelText('Gengar, 2 cards, selected')); // unselect
    await user.press(screen.getByLabelText('#150, 1 card, not selected'));
    await user.press(screen.getByText('Done (1)'));
    expect(await screen.findByText('No cards match these filters.')).toBeTruthy();
    expect(screen.queryByText(/No cards yet/)).toBeNull();
    await user.press(screen.getByText('Clear all'));
    expect(await screen.findByText('Gengar V')).toBeTruthy();
  });

  it('while details are fetched: a progress banner, "so far" on the count of a Pokémon filter, and it goes away when done', async () => {
    await db.run("UPDATE CatalogCard SET detailFetchedAt = NULL WHERE id = 'sv01-003'");
    let release: () => void = () => {};
    const gate = new Promise<void>((r) => { release = r; });
    const user = userEvent.setup();
    await render(<CollectionScreen db={db} onOpenCard={() => {}} />);
    let run: Promise<void> = Promise.resolve();
    await act(async () => { run = startBackfill(db, async () => { await gate; return { illustrator: 'Nishida', dexId: [94] }; }); });
    expect(await screen.findByText('Fetching card details 0 of 1')).toBeTruthy();
    await user.press(await open('Pokémon'));
    await user.press(await screen.findByLabelText('Gengar, 2 cards, not selected'));
    await user.press(screen.getByText('Done (1)'));
    expect(await screen.findByText('2 cards so far')).toBeTruthy();
    await act(async () => { release(); await run; });
    await waitFor(() => expect(screen.queryByText(/Fetching card details/)).toBeNull());
    expect(await screen.findByText('2 cards')).toBeTruthy();
  });

  it('a picker with nothing to pick says so', async () => {
    await db.exec('DELETE FROM CatalogCardDex');
    const user = userEvent.setup();
    await render(<CollectionScreen db={db} onOpenCard={() => {}} />);
    await user.press(await open('Pokémon'));
    expect(await screen.findByText('Nothing to pick yet.')).toBeTruthy();
  });
});
