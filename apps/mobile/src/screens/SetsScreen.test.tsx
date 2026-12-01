import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import '../i18n';
import { memoryDb } from '../db/testDb';
import { migrate } from '../db/schema';
import { getMeta } from '../db/meta';
import { getFavSets, setCardLangs, setLangOrder } from '../dex/prefs';
import type { Db } from '../db/types';
import { SetsScreen, shortSerieName } from './SetsScreen';

let db: Db;
const run = (sql: string, p: (string | number | null)[] = []) => db.run(sql, p);
const addSet = (id: string, lang: string, name: string, serie: string | null, total: number) =>
  run('INSERT INTO CatalogSet (id, lang, name, serie, cardCountOfficial, cardCountTotal) VALUES (?,?,?,?,?,?)', [id, lang, name, serie, total, total]);

beforeEach(async () => {
  db = memoryDb();
  await migrate(db);
  await addSet('PMCG1', 'ja', 'Expansion Pack', 'PMCG', 102);
  await addSet('SV8', 'ja', 'Super Electric Breaker', 'SV', 106);
  await addSet('sv01', 'it', 'Scarlatto e Violetto', 'sv', 198);
  await addSet('swsh3.5', 'en', 'Champions Path', 'swsh', 73);
  await run("INSERT INTO CatalogSerie VALUES ('PMCG','ja','PMCG',0), ('SV','ja','Scarlet & Violet',1), ('sv','it','Scarlatto',0), ('swsh','en','Sword & Shield',1)");
  await run("INSERT INTO CatalogCard (id, lang, setId, localId, name) VALUES ('SV8-001','ja','SV8','001','Tamatama')");
  await run("INSERT INTO OwnedCopy (cardId, language, variant, quantity, addedAt) VALUES ('SV8-001','ja','normal',1,0)");
});

it('opens on Japanese, shows each set with its owned count, and opens a set on tap', async () => {
  const user = userEvent.setup();
  const onOpenSet = jest.fn();
  await render(<SetsScreen db={db} onOpenSet={onOpenSet} />);
  expect(await screen.findByText('Super Electric Breaker')).toBeTruthy();
  expect(screen.getByText('1 / 106')).toBeTruthy();
  expect(screen.getByText('102 cards')).toBeTruthy(); // nothing owned yet: the size, not 0 / 102
  expect(screen.queryByText('Scarlatto e Violetto')).toBeNull();
  await user.press(screen.getByTestId('set-SV8'));
  expect(onOpenSet).toHaveBeenCalledWith(expect.objectContaining({ id: 'SV8', lang: 'ja' }));
});

it('switching language shows that language, tags English-only sets, and remembers the choice', async () => {
  const user = userEvent.setup();
  await render(<SetsScreen db={db} onOpenSet={() => {}} />);
  await screen.findByText('Super Electric Breaker');
  await user.press(screen.getByRole('tab', { name: 'IT' }));
  expect(await screen.findByText('Scarlatto e Violetto')).toBeTruthy();
  expect(screen.getByText('Champions Path')).toBeTruthy();
  expect(screen.getByText('EN only')).toBeTruthy();
  expect(screen.queryByText('Super Electric Breaker')).toBeNull();
  await waitFor(async () => expect(await getMeta(db, 'setsLang')).toBe('it'));
});

it('starts on the remembered language', async () => {
  await run("INSERT INTO Meta VALUES ('setsLang','it')");
  await render(<SetsScreen db={db} onOpenSet={() => {}} />);
  expect(await screen.findByText('Scarlatto e Violetto')).toBeTruthy();
});

it('series chips filter the grid and All clears the filter', async () => {
  const user = userEvent.setup();
  await render(<SetsScreen db={db} onOpenSet={() => {}} />);
  await screen.findByText('Super Electric Breaker');
  await user.press(screen.getByRole('button', { name: 'PMCG' }));
  expect(screen.getByText('Expansion Pack')).toBeTruthy();
  expect(screen.queryByText('Super Electric Breaker')).toBeNull();
  await user.press(screen.getByRole('button', { name: 'All' }));
  expect(screen.getByText('Super Electric Breaker')).toBeTruthy();
});

it('says so when a language has no sets', async () => {
  await run("DELETE FROM CatalogSet WHERE lang = 'it'");
  await run("INSERT INTO Meta VALUES ('setsLang','it')");
  await render(<SetsScreen db={db} onOpenSet={() => {}} />);
  expect(await screen.findByText('Champions Path')).toBeTruthy(); // en-only fallback still shows
  await run("DELETE FROM CatalogSet WHERE lang = 'en'");
  const user = userEvent.setup();
  await user.press(screen.getByRole('tab', { name: 'JA' }));
  await user.press(screen.getByRole('tab', { name: 'IT' }));
  expect(await screen.findByText('No sets in this language yet.')).toBeTruthy();
});

it('groups starred sets first, then sets I have started', async () => {
  const user = userEvent.setup();
  await addSet('SV7', 'ja', 'Stellar Miracle', 'SV', 102);
  await render(<SetsScreen db={db} onOpenSet={() => {}} />);
  expect(await screen.findByText(/^Started/)).toBeTruthy(); // SV8: I own a card
  await user.press(screen.getByRole('button', { name: 'Add Stellar Miracle to favourites' }));
  expect(await screen.findByText(/^Favourites/)).toBeTruthy();
  expect(await getFavSets(db)).toEqual(new Set(['ja:SV7']));
  await user.press(screen.getByRole('button', { name: 'Remove Stellar Miracle from favourites' }));
  await waitFor(() => expect(screen.queryByText(/^Favourites/)).toBeNull());
});

it('searches sets by name or code', async () => {
  const user = userEvent.setup();
  await render(<SetsScreen db={db} onOpenSet={() => {}} />);
  await screen.findByText('Super Electric Breaker');
  await user.type(screen.getByPlaceholderText('Search sets'), 'pmcg');
  expect(await screen.findByText('Expansion Pack')).toBeTruthy();
  expect(screen.queryByText('Super Electric Breaker')).toBeNull();
  await user.clear(screen.getByPlaceholderText('Search sets'));
  await user.type(screen.getByPlaceholderText('Search sets'), 'zzz');
  expect(await screen.findByText('No sets match.')).toBeTruthy();
});

it('shows only the card languages chosen in Settings, and no switch for just one', async () => {
  await setCardLangs(db, ['it']);
  await run("INSERT INTO Meta VALUES ('setsLang','ja')");
  await render(<SetsScreen db={db} onOpenSet={() => {}} />);
  expect(await screen.findByText('Scarlatto e Violetto')).toBeTruthy();
  expect(screen.queryByRole('tab', { name: 'JA' })).toBeNull();
  expect(screen.queryByRole('tab', { name: 'IT' })).toBeNull();
});

it('series chips drop the words every Japanese series shares', () => {
  expect(shortSerieName('ポケモンカードゲーム スカーレット&バイオレット')).toBe('スカーレット&バイオレット');
  expect(shortSerieName('剣と盾')).toBe('剣と盾');
  expect(shortSerieName('ポケモンカードゲーム')).toBe('ポケモンカードゲーム');
});

it('the language switch follows the order set in Settings', async () => {
  await setLangOrder(db, ['en', 'it', 'ja']);
  await render(<SetsScreen db={db} onOpenSet={() => {}} />);
  await screen.findByText('Champions Path'); // nothing remembered: opens on the first language
  expect(screen.getAllByRole('tab')).toHaveLength(3);
  expect(screen.getAllByText(/^(JA|IT|EN)$/).map((x) => x.props.children)).toEqual(['EN', 'IT', 'JA']);
});
