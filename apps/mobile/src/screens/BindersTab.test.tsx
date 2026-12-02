import { render, screen, userEvent, waitFor } from '@testing-library/react-native';
import i18n from '../i18n';
import { memoryDb } from '../db/testDb';
import { migrate } from '../db/schema';
import type { Db } from '../db/types';
import { createPicksBinder, createSetBinder, listBinders } from '../dex/binders';
import { addCopy } from '../dex/dex';
import { setCardLangs } from '../dex/prefs';
import { BindersTab } from './BindersTab';
import { CollectionScreen } from './CollectionScreen';

let db: Db;
beforeEach(async () => {
  await i18n.changeLanguage('en');
  db = memoryDb();
  await migrate(db);
  await setCardLangs(db, ['en']);
  await db.run("INSERT INTO CatalogSet VALUES ('sv01','en','Scarlet',NULL,NULL,NULL,2,2,NULL), ('sv02','en','Paldea',NULL,NULL,NULL,2,2,NULL)");
  for (const [id, set, n, name] of [['sv01-001', 'sv01', '001', 'A'], ['sv01-002', 'sv01', '002', 'B'], ['sv02-001', 'sv02', '001', 'C']])
    await db.run('INSERT INTO CatalogCard (id, lang, setId, localId, name) VALUES (?,?,?,?,?)', [id, 'en', set, n, name]);
});

describe('BindersTab', () => {
  it('empty: explains binders and, with no cards yet, says suggestions will appear', async () => {
    await render(<BindersTab db={db} onOpenBinder={() => {}} />);
    expect(await screen.findByText(/A binder is a set of pockets/)).toBeTruthy();
    expect(screen.getByText('Add a few cards and suggestions appear here.')).toBeTruthy();
    expect(screen.getByText('New binder')).toBeTruthy();
  });

  it('lists binders with progress and opens one', async () => {
    const id = await createSetBinder(db, { name: 'Scarlet', setId: 'sv01', lang: 'en' });
    await addCopy(db, { cardId: 'sv01-001', language: 'it', variant: 'normal' });
    const onOpenBinder = jest.fn();
    const user = userEvent.setup();
    await render(<BindersTab db={db} onOpenBinder={onOpenBinder} />);
    expect(await screen.findByText('1 of 2')).toBeTruthy();
    await user.press(screen.getByLabelText('Scarlet 1 of 2'));
    expect(onOpenBinder).toHaveBeenCalledWith(id);
  });

  it('suggests a started set and creates its binder with one tap', async () => {
    await addCopy(db, { cardId: 'sv02-001', language: 'en', variant: 'normal' });
    const onOpenBinder = jest.fn();
    const user = userEvent.setup();
    await render(<BindersTab db={db} onOpenBinder={onOpenBinder} />);
    await user.press(await screen.findByLabelText('Create Paldea'));
    await waitFor(() => expect(onOpenBinder).toHaveBeenCalled());
    expect((await listBinders(db, 'en')).map((b) => [b.binder.name, b.binder.kind, b.binder.setId])).toEqual([['Paldea', 'set', 'sv02']]);
  });

  it('new binder from a set: choose it, name it (prefilled), save', async () => {
    const onOpenBinder = jest.fn();
    const user = userEvent.setup();
    await render(<BindersTab db={db} onOpenBinder={onOpenBinder} />);
    await user.press(await screen.findByText('New binder'));
    await user.press(screen.getByText('Follow a set'));
    await user.press(await screen.findByLabelText('Scarlet'));
    expect((await screen.findByLabelText('Binder name')).props.value).toBe('Scarlet');
    await user.press(screen.getByText('Save'));
    await waitFor(() => expect(onOpenBinder).toHaveBeenCalled());
    expect((await listBinders(db, 'en'))[0].binder).toMatchObject({ name: 'Scarlet', kind: 'set', setId: 'sv01', lang: 'en' });
  });

  it('new picked binder: a duplicate name is refused inline and nothing is created twice', async () => {
    await createPicksBinder(db, 'Mine');
    const user = userEvent.setup();
    await render(<BindersTab db={db} onOpenBinder={() => {}} />);
    await user.press(await screen.findByText('New binder'));
    await user.press(screen.getByText('Pick cards'));
    await user.type(await screen.findByLabelText('Binder name'), 'mine');
    await user.press(screen.getByText('Save'));
    expect(await screen.findByText('You already have a binder with this name.')).toBeTruthy();
    expect(await listBinders(db, 'en')).toHaveLength(1);
  });

  it('is the Binders segment of Collection', async () => {
    await createPicksBinder(db, 'Mine');
    const onOpenBinder = jest.fn();
    const user = userEvent.setup();
    await render(<CollectionScreen db={db} onOpenCard={() => {}} onOpenBinder={onOpenBinder} />);
    await user.press(await screen.findByText('Binders'));
    expect(await screen.findByText('Mine')).toBeTruthy();
  });
});
