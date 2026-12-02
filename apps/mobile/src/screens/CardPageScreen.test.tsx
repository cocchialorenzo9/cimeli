import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import i18next from 'i18next';
import '../i18n';
import { addPick, createPicksBinder } from '../dex/binders';
import { addCopy } from '../dex/dex';
import { memoryDb } from '../db/testDb';
import { migrate } from '../db/schema';
import type { Db } from '../db/types';
import type { FetchJson } from '../catalog/tcgdex';
import { CardPageScreen } from './CardPageScreen';

let db: Db;
beforeEach(async () => {
  db = memoryDb();
  await migrate(db);
  await db.run("INSERT INTO CatalogCard (id, lang, setId, localId, name, imageUrl) VALUES ('SV8-031','ja','SV8','031','Pikachu ex','https://img/031')");
});
const detail = (trend: number | null) => async () => ({
  illustrator: 'rika', rarity: 'Uncommon', variants: { normal: true, reverse: true },
  pricing: { cardmarket: { updated: '2026-11-30T22:24:05.867Z', unit: 'EUR', trend, low: 0.02 } },
});
const show = (fetchJson: FetchJson) => render(<CardPageScreen db={db} cardId="SV8-031" lang="ja" fetchJson={fetchJson} />);

it('shows the stored card at once, then fills in artist, variants and the price line', async () => {
  await show(detail(0.04));
  expect(await screen.findByText('Pikachu ex')).toBeTruthy();
  expect(await screen.findByText('rika')).toBeTruthy();
  expect(screen.getByText('Normal')).toBeTruthy();
  expect(screen.getByText('Reverse holo')).toBeTruthy();
  expect(screen.getByText(/Cardmarket trend .*0\.04.* low .*0\.02.* all languages · updated 2026-11-30/)).toBeTruthy();
});

it('says "No Cardmarket price" instead of 0', async () => {
  await show(detail(0));
  expect(await screen.findByText('No Cardmarket price')).toBeTruthy();
  expect(screen.queryByText(/0\.00/)).toBeNull();
});

it('offline with nothing cached says details are unavailable but still shows the card', async () => {
  await show(() => Promise.reject(new Error('offline')));
  expect(await screen.findByText('Pikachu ex')).toBeTruthy();
  await waitFor(() => expect(screen.getByText('Details unavailable offline.')).toBeTruthy());
});

it('lists my copies, or says I do not own the card', async () => {
  await show(detail(0.04));
  expect(await screen.findByText("You don't own this card yet.")).toBeTruthy();
  await addCopy(db, { cardId: 'SV8-031', language: 'ja', variant: 'reverse' });
  await addCopy(db, { cardId: 'SV8-031', language: 'ja', variant: 'reverse' }, { confirmDuplicate: true });
  await render(<CardPageScreen db={db} cardId="SV8-031" lang="ja" fetchJson={detail(0.04)} />);
  expect((await screen.findAllByText('2 × Reverse holo · JA')).length).toBeGreaterThan(0);
});

it('adds the card from its page with the same "Is this:" sheet', async () => {
  const user = userEvent.setup();
  await show(detail(0.04));
  await user.press(await screen.findByRole('button', { name: 'Add to collection' }));
  expect(await screen.findByText('Is this:')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Add + scan next' })).toBeNull();
  await user.press(screen.getByRole('button', { name: 'Add' }));
  expect((await screen.findAllByText('1 × Normal · JA')).length).toBeGreaterThan(0);
  expect(screen.queryByText('Is this:')).toBeNull();
});

it('removes one copy at a time and confirms before the last one goes', async () => {
  const user = userEvent.setup();
  await addCopy(db, { cardId: 'SV8-031', language: 'ja', variant: 'normal' });
  await addCopy(db, { cardId: 'SV8-031', language: 'ja', variant: 'normal' }, { confirmDuplicate: true });
  await show(detail(0.04));
  await user.press(await screen.findByRole('button', { name: 'Remove one: 2 × Normal · JA' }));
  expect((await screen.findAllByText('1 × Normal · JA')).length).toBeGreaterThan(0);
  await user.press(screen.getByRole('button', { name: 'Remove one: 1 × Normal · JA' }));
  expect(await screen.findByText('Remove your last copy?')).toBeTruthy();
  await user.press(screen.getByRole('button', { name: 'Remove' }));
  expect(await screen.findByText("You don't own this card yet.")).toBeTruthy();
});

it('shows the set name next to its code', async () => {
  await db.run("INSERT INTO CatalogSet (id, lang, name, cardCountOfficial, cardCountTotal) VALUES ('SV8','ja','超電ブレイカー',106,106)");
  await show(detail(0.04));
  expect(await screen.findByText('超電ブレイカー · SV8')).toBeTruthy();
});

it('follows the UI language', async () => {
  await i18next.changeLanguage('it');
  await show(detail(0.04));
  expect(await screen.findByText('Non possiedi ancora questa carta.')).toBeTruthy();
  expect(await screen.findByText(/Trend Cardmarket/)).toBeTruthy();
  await i18next.changeLanguage('en');
});

it('says so for a card that is not in the catalogue', async () => {
  await render(<CardPageScreen db={db} cardId="zzz-1" lang="ja" fetchJson={detail(1)} />);
  expect(await screen.findByText('Card not found.')).toBeTruthy();
});

describe('In binders', () => {
  it('says so when the card is in no binder', async () => {
    await show(detail(0.04));
    expect(await screen.findByText('Not in any binder')).toBeTruthy();
  });

  it('lists the binders holding the card and opens one', async () => {
    const id = await createPicksBinder(db, 'Pikachus');
    await addPick(db, id, 'SV8-031');
    const onOpenBinder = jest.fn();
    const user = userEvent.setup();
    await render(<CardPageScreen db={db} cardId="SV8-031" lang="ja" fetchJson={detail(0.04)} onOpenBinder={onOpenBinder} />);
    await user.press(await screen.findByLabelText('Open Pikachus'));
    expect(onOpenBinder).toHaveBeenCalledWith(id);
  });
});
