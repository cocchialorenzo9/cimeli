import { render, screen, userEvent } from '@testing-library/react-native';
import '../i18n';
import { memoryDb } from '../db/testDb';
import { migrate } from '../db/schema';
import type { Db } from '../db/types';
import { SetPageScreen } from './SetPageScreen';

let db: Db;
beforeEach(async () => {
  db = memoryDb();
  await migrate(db);
  await db.run("INSERT INTO CatalogSet VALUES ('SV8','ja','Super Electric Breaker',NULL,NULL,NULL,106,138,NULL)");
  for (const [local, name] of [['001', 'Tamatama'], ['002', 'Exeggutor'], ['031', 'Pikachu ex']])
    await db.run('INSERT INTO CatalogCard (id, lang, setId, localId, name, imageUrl) VALUES (?,?,?,?,?,?)', [`SV8-${local}`, 'ja', 'SV8', local, name, `https://img/${local}`]);
  await db.run("INSERT INTO OwnedCopy (cardId, language, variant, quantity, addedAt) VALUES ('SV8-031','ja','normal',2,0)");
});
const open = (onOpenCard = jest.fn()) => render(<SetPageScreen db={db} setId="SV8" lang="ja" onOpenCard={onOpenCard} />);

it('shows every card with a quantity badge on the owned ones', async () => {
  await open();
  expect(await screen.findByLabelText('031 Pikachu ex')).toBeTruthy();
  expect(screen.getByLabelText('001 Tamatama')).toBeTruthy();
  expect(screen.getByText('×2')).toBeTruthy();
  expect(screen.getAllByText(/^×/)).toHaveLength(1);
  expect(screen.getByLabelText('1 / 138')).toBeTruthy(); // completion ring
});

it('Owned and Missing filters split the set', async () => {
  const user = userEvent.setup();
  await open();
  await screen.findByLabelText('031 Pikachu ex');
  await user.press(screen.getByRole('tab', { name: 'Owned' }));
  expect(await screen.findByLabelText('031 Pikachu ex')).toBeTruthy();
  expect(screen.queryByLabelText('001 Tamatama')).toBeNull();
  await user.press(screen.getByRole('tab', { name: 'Missing' }));
  expect(await screen.findByLabelText('001 Tamatama')).toBeTruthy();
  expect(screen.queryByLabelText('031 Pikachu ex')).toBeNull();
});

it('searches by name and by number', async () => {
  const user = userEvent.setup();
  await open();
  await screen.findByLabelText('031 Pikachu ex');
  await user.type(screen.getByPlaceholderText('Search name or number'), 'exeg');
  expect(await screen.findByLabelText('002 Exeggutor')).toBeTruthy();
  expect(screen.queryByLabelText('001 Tamatama')).toBeNull();
  await user.clear(screen.getByPlaceholderText('Search name or number'));
  await user.type(screen.getByPlaceholderText('Search name or number'), '31');
  expect(await screen.findByLabelText('031 Pikachu ex')).toBeTruthy();
  expect(screen.queryByLabelText('002 Exeggutor')).toBeNull();
});

it('says so when nothing matches, and opens a card on tap', async () => {
  const user = userEvent.setup();
  const onOpenCard = jest.fn();
  await open(onOpenCard);
  await user.press(await screen.findByLabelText('001 Tamatama'));
  expect(onOpenCard).toHaveBeenCalledWith('SV8-001');
  await user.type(screen.getByPlaceholderText('Search name or number'), 'zzz');
  expect(await screen.findByText('No cards match.')).toBeTruthy();
});
