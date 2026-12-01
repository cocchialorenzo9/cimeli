import { fireEvent, render, screen, userEvent, waitFor } from '@testing-library/react-native';
import i18next from 'i18next';
import '../i18n';
import { getLanguagePreference } from '../i18n';
import { getCardLangs, getLangOrder } from '../dex/prefs';
import { getMeta, setMeta } from '../db/meta';
import { memoryDb } from '../db/testDb';
import { migrate } from '../db/schema';
import type { Db } from '../db/types';
import type { FetchJson } from '../catalog/tcgdex';
import { SettingsScreen } from './SettingsScreen';

let db: Db;
beforeEach(async () => { db = memoryDb(); await migrate(db); });
afterEach(() => i18next.changeLanguage('en'));

const set = (id: string) => ({ id, name: `Set ${id}`, cardCount: { official: 10, total: 10 } });
const DATA: Record<string, unknown> = { '/en/series/tcgp': { sets: [] }, '/ja/sets': [set('SV8')], '/ja/cards': [], '/it/sets': [], '/it/cards': [], '/en/sets': [], '/en/cards': [] };
const online: FetchJson = async (p) => { if (!(p in DATA)) throw new Error('404'); return DATA[p]; };
const offline: FetchJson = () => Promise.reject(new Error('offline'));
const show = (fetchJson: FetchJson = online, deviceLanguage = 'en') => render(<SettingsScreen db={db} deviceLanguage={deviceLanguage} version="1.2.3" fetchJson={fetchJson} />);

it('shows the version and that the catalogue was never downloaded', async () => {
  await show();
  expect(screen.getByText('Version 1.2.3')).toBeTruthy();
  expect(await screen.findByText('Not downloaded yet')).toBeTruthy();
});

it('switching the language changes the UI at once and is remembered', async () => {
  const user = userEvent.setup();
  await show();
  await user.press(screen.getByRole('tab', { name: 'Italiano' }));
  expect(await screen.findByText("Lingua dell'app")).toBeTruthy();
  expect(i18next.language).toBe('it');
  await waitFor(async () => expect(await getLanguagePreference(db)).toBe('it'));
  await user.press(screen.getByRole('tab', { name: 'English' }));
  expect(await screen.findByText('App language')).toBeTruthy();
});

it('System follows the phone language', async () => {
  const user = userEvent.setup();
  await show(online, 'it');
  await user.press(screen.getByRole('tab', { name: 'English' }));
  await screen.findByText('App language');
  await user.press(screen.getByRole('tab', { name: 'System' }));
  expect(await screen.findByText("Lingua dell'app")).toBeTruthy(); // phone is Italian
});

it('re-sync replaces the catalogue and shows the new date', async () => {
  await setMeta(db, 'catalogSyncedAt', '1000');
  const user = userEvent.setup();
  await show();
  await user.press(screen.getByRole('button', { name: 'Update catalogue' }));
  expect(await screen.findByText('Catalogue updated.')).toBeTruthy();
  expect(Number(await getMeta(db, 'catalogSyncedAt'))).toBeGreaterThan(1000);
  expect((await db.all<{ n: number }>('SELECT count(*) n FROM CatalogSet'))[0].n).toBe(1);
});

it('a failed re-sync says so and keeps the old catalogue', async () => {
  await setMeta(db, 'catalogSyncedAt', '1000');
  await db.run("INSERT INTO CatalogSet (id, lang, name, cardCountOfficial, cardCountTotal) VALUES ('OLD','ja','Old',1,1)");
  const user = userEvent.setup();
  await show(offline);
  await user.press(screen.getByRole('button', { name: 'Update catalogue' }));
  expect(await screen.findByText("Couldn't update. Your current catalogue is unchanged.")).toBeTruthy();
  expect((await db.all<{ id: string }>('SELECT id FROM CatalogSet')).map((r) => r.id)).toEqual(['OLD']);
  expect(await getMeta(db, 'catalogSyncedAt')).toBe('1000');
});

it('chooses card languages and keeps at least one', async () => {
  const user = userEvent.setup();
  await show();
  const ja = await screen.findByRole('checkbox', { name: 'Japanese' });
  await waitFor(() => expect(ja.props.accessibilityState).toEqual({ checked: true }));
  await user.press(screen.getByRole('checkbox', { name: 'Italian' }));
  await user.press(screen.getByRole('checkbox', { name: 'English' }));
  await waitFor(async () => expect(await getCardLangs(db)).toEqual(['ja']));
  await user.press(screen.getByRole('checkbox', { name: 'Japanese' }));
  expect(await screen.findByText('Keep at least one language.')).toBeTruthy();
  expect(await getCardLangs(db)).toEqual(['ja']);
});

it('reorders card languages and saves the order', async () => {
  await show();
  await screen.findByRole('checkbox', { name: 'English' });
  fireEvent(screen.getByTestId('reorder-en'), 'accessibilityAction', { nativeEvent: { actionName: 'moveUp' } });
  await waitFor(async () => expect(await getLangOrder(db)).toEqual(['ja', 'en', 'it']));
  expect(await getCardLangs(db)).toEqual(['ja', 'en', 'it']);
});
