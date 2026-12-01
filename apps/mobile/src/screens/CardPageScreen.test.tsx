import { render, screen, waitFor } from '@testing-library/react-native';
import i18next from 'i18next';
import '../i18n';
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
